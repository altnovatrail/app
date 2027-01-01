#!/usr/bin/env bash
# A root of this run alone and the certificate of localhost it signs, in the folder given: root.crt,
# leaf.key and leaf.crt. The root's key is gone with the run of this script.
set -euo pipefail
cd "${1:?a folder}"
# A configuration of its own: what the machine's openssl adds by itself differs.
cat > cert.cnf << 'END'
[req]
distinguished_name = name
prompt = no
[name]
CN = localhost
[root]
basicConstraints = critical, CA:TRUE
keyUsage = critical, keyCertSign
subjectKeyIdentifier = hash
[leaf]
basicConstraints = CA:FALSE
subjectAltName = DNS:localhost
keyUsage = critical, digitalSignature, keyEncipherment
extendedKeyUsage = serverAuth
END
openssl req -x509 -newkey rsa:2048 -nodes -sha256 -days 2 -config cert.cnf -extensions root \
    -subj "/CN=NovaTrail walk" -keyout root.key -out root.crt 2> /dev/null
openssl req -new -newkey rsa:2048 -nodes -sha256 -config cert.cnf -keyout leaf.key -out leaf.csr 2> /dev/null
openssl x509 -req -in leaf.csr -CA root.crt -CAkey root.key -set_serial 2 -days 2 -sha256 \
    -extfile cert.cnf -extensions leaf -out leaf.crt 2> /dev/null
rm root.key leaf.csr cert.cnf
