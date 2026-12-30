#!/usr/bin/env bash
# Prepares an Ubuntu server for Kinga, or updates one after a change in this
# folder. Safe to run again: it keeps the database and /etc/kinga/kinga.env.
# Run from a copy of this folder: sudo ./setup.sh ["ssh-ed25519 AAAA..."]
# The optional public key is the one GitHub Actions deploys with. It can only
# run kinga-deploy.
set -euo pipefail
cd "$(dirname "$0")"
exec 9> /run/lock/kinga-deploy.lock
flock -n 9 || { echo "A deploy or restore is running." >&2; exit 1; }

apt-get install -y -qq --no-install-recommends postgresql nodejs apache2 curl age > /dev/null
command -v certbot > /dev/null || apt-get install -y -qq --no-install-recommends certbot > /dev/null
# Older Ubuntu releases package a Node that's too old (see "engines" in package.json).
# The path is the one kinga.service runs.
/usr/bin/node -e 'const [a, b] = process.versions.node.split(".").map(Number); process.exit(a > 22 || (a === 22 && b >= 12) ? 0 : 1)' ||
  { echo "Kinga needs Node 22.12 or later, and /usr/bin/node is $(/usr/bin/node -v). Install a newer one there and run this again." >&2; exit 1; }

id kinga > /dev/null 2>&1 || useradd --system --home-dir /srv/kinga --shell /usr/sbin/nologin kinga
# Unpacks releases, and is the login GitHub Actions deploys with if a key is given.
id kinga-deploy > /dev/null 2>&1 || useradd --system --create-home --shell /bin/bash kinga-deploy
install -d /srv/kinga
install -d -o root -g root /srv/kinga/releases
install -d -m 750 -g kinga /etc/kinga

# The app connects over the local socket as its own user, so there's no password.
pg() { runuser -u postgres -- psql -v ON_ERROR_STOP=1 -qAt "$@"; }
[ "$(pg -c "select 1 from pg_roles where rolname = 'kinga'")" = 1 ] || pg -c "create role kinga login"
[ "$(pg -c "select 1 from pg_database where datname = 'kinga'")" = 1 ] || pg -c "create database kinga owner kinga"
pg -c "revoke connect on database kinga from public"

if [ ! -e /etc/kinga/kinga.env ]; then
  (umask 077; cat > /etc/kinga/kinga.env <<ENV
DATABASE_URL=postgres://kinga@/kinga?host=/var/run/postgresql
APP_URL=https://kinga.bidii.online
BETTER_AUTH_SECRET=$(openssl rand -hex 32)
CRON_SECRET=$(openssl rand -hex 32)
# Prints emails to the log. Replace it with SMTP_URL and EMAIL_FROM before anyone
# signs up: an alert printed to the log counts as sent, so it isn't sent again.
EMAIL_LOG_ONLY=true
ENV
  )
  chown root:kinga /etc/kinga/kinga.env
  chmod 640 /etc/kinga/kinga.env
fi

# Upgrade existing installations without rotating a live signing secret.
if ! grep -q '^BETTER_AUTH_SECRET=' /etc/kinga/kinga.env; then
  printf '\nBETTER_AUTH_SECRET=%s\n' "$(openssl rand -hex 32)" >> /etc/kinga/kinga.env
fi

install -m 755 kinga-deploy kinga-backup kinga-backup-alert kinga-reminders kinga-restore /usr/local/sbin/
install -m 644 kinga.service kinga-backup.service kinga-backup.timer kinga-backup-alert@.service kinga-reminders.service kinga-reminders.timer /etc/systemd/system/
systemctl daemon-reload
# kinga-restore keeps the app off until the restore is finished or cancelled. Its
# signs are a prepared copy, the mark finish leaves, and a read-only live database.
restoring="$(pg <<'SQL'
select 1 from pg_database d
where datname in ('kinga_loading', 'kinga_restore')
  or (datname = 'kinga' and shobj_description(oid, 'pg_database') = 'restored, not started')
  or (datname = 'kinga' and exists (select 1 from pg_db_role_setting where setdatabase = d.oid and setrole = 0 and 'default_transaction_read_only=on' = any(setconfig)))
limit 1
SQL
)"
if [ -n "$restoring" ]; then
  echo "A restore is under way, so the app is left as it is. Run kinga-restore finish or cancel." >&2
else
  systemctl try-restart kinga
  systemctl enable -q kinga
fi
systemctl enable -q --now kinga-backup.timer kinga-reminders.timer

if [ -n "${1:-}" ]; then
  echo 'kinga-deploy ALL=(root) NOPASSWD: /usr/local/sbin/kinga-deploy *' > /etc/sudoers.d/kinga-deploy
  chmod 440 /etc/sudoers.d/kinga-deploy
  visudo -cqf /etc/sudoers.d/kinga-deploy
  install -d /home/kinga-deploy/.ssh
  printf 'restrict,command="sudo -n /usr/local/sbin/kinga-deploy \\"$SSH_ORIGINAL_COMMAND\\"" %s\n' "$1" > /home/kinga-deploy/.ssh/authorized_keys
fi

install -m 644 apache-kinga.conf /etc/apache2/sites-available/kinga.conf
a2enmod -q proxy_http headers ssl
a2ensite -q kinga
apache2ctl configtest
systemctl restart apache2
echo "Server ready."
