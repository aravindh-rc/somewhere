#!/bin/sh
# Rebuilds the app's signing certificate from the SIGNING_KEY secret, for one build only.
# The certificate comes out identical every time (fixed number, dates and name), which is what lets
# Android accept each new APK as an update. Nothing here is printed or saved to the repository.
set -eu
[ -n "${SIGNING_KEY:-}" ] || { echo "SIGNING_KEY is empty"; exit 1; }
dir=$(mktemp -d); umask 077
printf '%s' "$SIGNING_KEY" | tr -d ' \r\n\t"' | base64 -d > "$dir/key.der" 2>/dev/null || { echo "::error::SIGNING_KEY isn't complete. Copy the whole key again."; exit 1; }
openssl pkey -inform DER -in "$dir/key.der" -out "$dir/key.pem" 2>/dev/null || { echo "::error::SIGNING_KEY isn't a valid key. Copy the whole key again."; exit 1; }
openssl req -new -sha256 -key "$dir/key.pem" -subj "/C=IN/O=Zukonium/CN=Somewhere" -out "$dir/csr.pem"
: > "$dir/index"; echo 01 > "$dir/serial"
cat > "$dir/ca.cnf" <<EOF
[ca]
default_ca = me
[me]
database = $dir/index
serial = $dir/serial
new_certs_dir = $dir
default_md = sha256
policy = any
unique_subject = no
[any]
countryName = optional
organizationName = optional
commonName = supplied
EOF
openssl ca -batch -notext -selfsign -config "$dir/ca.cnf" -keyfile "$dir/key.pem" -in "$dir/csr.pem" -startdate 20260101000000Z -enddate 20560101000000Z -out "$dir/cert.pem" 2>/dev/null
pass=$(openssl rand -hex 24)
openssl pkcs12 -export -name somewhere -inkey "$dir/key.pem" -in "$dir/cert.pem" -passout "pass:$pass" -out "$dir/somewhere.p12"
rm -f "$dir/key.der" "$dir/key.pem"
echo "Certificate: $(openssl x509 -in "$dir/cert.pem" -noout -fingerprint -sha256)"
if [ -n "${GITHUB_ENV:-}" ]; then
  echo "::add-mask::$pass"
  { echo "KEYSTORE_FILE=$dir/somewhere.p12"; echo "KEYSTORE_PASS=$pass"; } >> "$GITHUB_ENV"
else echo "KEYSTORE_FILE=$dir/somewhere.p12"; fi
