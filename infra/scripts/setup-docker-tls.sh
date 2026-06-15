#!/usr/bin/env bash
# setup-docker-tls.sh
# Run this script on your Ubuntu VM (192.168.134.131) to configure Docker daemon
# with TLS authentication on TCP port 2375.

set -euo pipefail

# 1. Create directory for Docker TLS certificates
sudo mkdir -p /etc/docker/certs
sudo chmod 700 /etc/docker/certs

# 2. Generate CA key and certificate
openssl genrsa -out ca-key.pem 4096
openssl req -new -x509 -days 365 -key ca-key.pem -sha256 -subj "/CN=Docker-CA" -out ca.pem

# 3. Generate server key and CSR
openssl genrsa -out server-key.pem 4096
openssl req -new -key server-key.pem -subj "/CN=192.168.134.131" -out server.csr

# 4. Sign server certificate with the CA
openssl x509 -req -in server.csr -CA ca.pem -CAkey ca-key.pem -CAcreateserial -days 365 -sha256 -out server-cert.pem

# 5. Move certificates to Docker directory and set permissions
sudo cp ca.pem server-cert.pem server-key.pem /etc/docker/certs/
sudo chmod 400 /etc/docker/certs/server-key.pem
sudo chmod 444 /etc/docker/certs/ca.pem /etc/docker/certs/server-cert.pem

# 6. Create /etc/docker/daemon.json if it doesn't exist, or update it
sudo tee /etc/docker/daemon.json > /dev/null <<'EOF'
{
  "hosts": ["tcp://192.168.134.131:2375", "unix:///var/run/docker.sock"],
  "tlsverify": true,
  "tlscacert": "/etc/docker/certs/ca.pem",
  "tlscert": "/etc/docker/certs/server-cert.pem",
  "tlskey": "/etc/docker/certs/server-key.pem"
}
EOF

# 7. Reload systemd and restart Docker service
sudo systemctl daemon-reload
sudo systemctl restart docker

# 8. Verify Docker is listening on the TCP port
if sudo ss -ltnp | grep -q ':2375'; then
  echo "Docker is now listening on tcp://192.168.134.131:2375"
else
  echo "ERROR: Docker is not listening on port 2375. Check daemon.json and logs."
  exit 1
fi

# 9. (Optional) Open firewall for port 2375 – uncomment if using ufw
# sudo ufw allow 2375/tcp

echo "Setup complete. You can now connect from Windows using Docker client with TLS certificates."
