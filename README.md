# Yashinu Colab

A lightweight cloud‑based code runner that executes **Python**, **Node.js** and **C** snippets in isolated Docker containers. It provides Google OAuth login, execution history, and a modern Angular front‑end.

---

## Quick Overview
- **Frontend** – Angular 17 (stand‑alone components).
- **Backend** – Spring Boot 3 exposing a REST API.
- **Execution** – Code is run in short‑lived Docker containers with resource limits.

---

## Infra Guide
- **VM Setup**: Run `infra/setup_vm.sh` to provision a Debian VM, install Docker, Java, Node, and PostgreSQL.
- **Docker**: Ensure Docker daemon is reachable via TCP (e.g., `tcp://<HOST_IP>:2375`). You can also use Docker Compose for multi‑service orchestration.
- **SSH**: Connect with `ssh -i ~/.ssh/id_rsa user@<HOST_IP>` for manual maintenance.
- **Environment**: Source `infra/env.sh` to export DB URL, Docker host, and other required vars.

---

## Optional K3s Setup
- **Install K3s**: Run `infra/k3s_install.sh` to spin up a single‑node K3s cluster.
- **Configure**: `export KUBECONFIG=$(pwd)/infra/k3s/kubeconfig.yaml`.
- **Deploy**: `kubectl apply -f infra/k8s/` to launch backend and frontend pods.
- **Access**: Frontend at `http://localhost`, backend API at `http://localhost:8080`.

## Getting Started
### Prerequisites
- Java 17+, Node 18+, npm
- Docker daemon (TCP access if running on a VM)
- PostgreSQL (optional, for persistent history)

### Setup
1. **Frontend**
   ```bash
   cp Front/src/environments/environment.example.ts Front/src/environments/environment.ts
   # Edit the file – set apiBaseUrl and googleClientId
   ```
2. **Backend**
   ```bash
   cp Back/src/main/resources/application-local.example.yml Back/src/main/resources/application-local.yml
   # Edit the file – configure database and Docker host if needed
   ```
3. Run the services
   ```bash
   # Backend
   cd Back
   ./mvnw spring-boot:run

   # Frontend
   cd ../Front
   npm install
   npm start   # http://localhost:4200
   ```

---

## Environment Variables Summary
| File | Contains |
|---|---|
| `Front/src/environments/environment.ts` | API URL, Google client ID |
| `Back/src/main/resources/application-local.yml` | DB credentials, Docker host, Google client ID |

---

## Security Notes
- Sensitive files are listed in `.gitignore`.
- JWT tokens are stored in `localStorage` on the client.
- Docker containers run with CPU/memory limits and a timeout.

---


