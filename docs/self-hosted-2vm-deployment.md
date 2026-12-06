# OpenOrg HRMS — Self-Hosted 2-VM Public Deployment Guide (VirtualBox + Docker + Nginx + ngrok)

This guide documents how to deploy **OpenOrg HRMS** for public internet access at **$0 cloud cost** using two headless Ubuntu Server VMs on VirtualBox, separated into a **Frontend/Proxy tier (VM 1)** and a **Backend/Database tier (VM 2)**, exposed cleanly through a **single ngrok static domain**.

---

## 1. Architecture Overview

```text
Public User (Internet)
        |
        v
https://<your-static-domain>.ngrok-free.dev   (1 ngrok account, free static domain)
        |
        v
+---------------------------------------------+
| VM 1 — Frontend + Nginx (e.g. 192.168.29.X) |
|  • /        -> Vite React SPA (127.0.0.1:3010)
|  • /api/*   -> Reverse proxy to VM 2        |
+----------------------+----------------------+
                       |  (Private LAN only: 192.168.29.Y:8090)
                       v
+---------------------------------------------+
| VM 2 — Backend + Postgres (192.168.29.Y)    |
|  • Spring Boot API (:8090, UFW locked)      |
|  • PostgreSQL 16 (internal Docker network)  |
+---------------------------------------------+
```

### Why 1 Reverse Proxy + 1 ngrok Tunnel (Instead of 2 ngrok Accounts)?
- **Zero CORS issues:** Both the React SPA (`/`) and the REST API (`/api/*`) are served from the exact same HTTPS origin.
- **No ngrok interstitial breaking API calls:** Visitors pass the one-time ngrok notice on `/` once, and all subsequent Axios `/api/*` requests succeed cleanly.
- **Stronger security:** PostgreSQL and Spring Boot (`:8090`) are never exposed directly to the public internet—VM 2's firewall only accepts traffic on `:8090` from VM 1's private LAN IP.

---

## 2. VirtualBox VM Sizing & Setup

Create two headless **Ubuntu Server 24.04 LTS** VMs (no desktop GUI needed; manage both over SSH):

| Setting | VM 1 — Frontend (`open-hrms-vm1`) | VM 2 — Backend + DB (`open-hrms-vm2`) |
| :--- | :--- | :--- |
| **OS** | Ubuntu Server 24.04 LTS (headless) | Ubuntu Server 24.04 LTS (headless) |
| **RAM** | **2 GB** | **4 GB** |
| **vCPUs** | **2 vCPUs** | **2 vCPUs** |
| **Disk (VDI)** | **20 GB** (Dynamically Allocated) | **25 GB** (Dynamically Allocated) |
| **Network** | **Bridged Adapter** → Host Ethernet NIC | **Bridged Adapter** → Host Ethernet NIC |

### Fast VM Creation Tips
1. During Ubuntu Server setup on **VM 1**, enable **Install OpenSSH server**.
2. Install Docker on **VM 1**:
   ```bash
   curl -fsSL https://get.docker.com | sudo sh
   sudo usermod -aG docker $USER
   newgrp docker
   docker ps
   ```
3. **Clone VM 1 → VM 2:** Shut down VM 1 (`sudo poweroff`), right-click in VirtualBox → **Clone** → select **Full clone** and **Generate new MAC addresses for all network adapters** (so VM 2 receives its own LAN IP). Set VM 2 RAM to 4 GB, boot both via **Start → Headless Start**, and rename VM 2:
   ```bash
   sudo hostnamectl set-hostname open-hrms-vm2
   ```
4. Check each VM's LAN IP (`hostname -I`), and connect from your workstation via SSH:
   ```bash
   ssh <vm-user>@<VM1-IP>
   ssh <vm-user>@<VM2-IP>
   ```
   *(Optional: Reserve both IPs in your router's DHCP settings so they never change across reboots.)*

---

## 3. Claim Your Free ngrok Static Domain

1. Sign in at [dashboard.ngrok.com](https://dashboard.ngrok.com/).
2. Go to **Domains** → click **+ New Domain** to claim your 1 free permanent static domain (e.g., `<your-static-domain>.ngrok-free.dev`).
3. Copy your **Authtoken** from **Your Authtoken**.

---

## 4. Deploy Backend + PostgreSQL on VM 2

SSH into **VM 2 (`open-hrms-vm2`)**:

```bash
git clone https://github.com/shantanugupta07/open-hrms
cd open-hrms
cp .env.example .env
nano .env
```

Update `.env` on VM 2 (replace `<VM1-IP>` and `<your-static-domain>`):
```env
POSTGRES_DB=openorg_hrms
POSTGRES_USER=openorg
POSTGRES_PASSWORD=<strong-postgres-password>

API_PORT=8090
CORS_ALLOWED_ORIGINS=http://<VM1-IP>,https://<your-static-domain>.ngrok-free.dev
SEED_DEMO_DATA=true
JWT_SECRET=<strong-random-64-char-secret>
```

Start PostgreSQL and the Spring Boot API:
```bash
docker compose up -d --build db api
```

Verify health and lock down the firewall so **only VM 1** can reach port `8090`:
```bash
curl http://127.0.0.1:8090/actuator/health
# Expected: {"status":"UP","groups":["liveness","readiness"]}

sudo ufw allow ssh
sudo ufw allow from <VM1-IP> to any port 8090 proto tcp
sudo ufw enable
```

*(Whenever you later edit `.env` on VM 2, apply changes without rebuilding via `docker compose up -d api`.)*

---

## 5. Deploy Frontend + Nginx + ngrok on VM 1

SSH into **VM 1 (`open-hrms-vm1`)**:

### 5.1 Verify Connectivity to VM 2
```bash
curl http://<VM2-IP>:8090/actuator/health
# Expected: {"status":"UP","groups":["liveness","readiness"]}
```

### 5.2 Build & Start the Frontend Container
```bash
git clone https://github.com/shantanugupta07/open-hrms
cd open-hrms
cp .env.example .env
nano .env
```

Set `VITE_API_BASE_URL` in VM 1's `.env` to your public ngrok static domain:
```env
VITE_API_BASE_URL=https://<your-static-domain>.ngrok-free.dev
```

Build and start only the `web` service:
```bash
docker compose up -d --build --no-deps web
```

### 5.3 Install & Configure Nginx Reverse Proxy
```bash
sudo apt update && sudo apt install -y nginx

sudo tee /etc/nginx/sites-available/openorg > /dev/null <<'EOF'
server {
    listen 80;
    server_name _;

    client_max_body_size 5M;

    # Proxy API requests to Backend VM (VM 2)
    location /api/ {
        proxy_pass http://<VM2-IP>:8090;
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto $scheme;
    }

    # Proxy SPA requests to Frontend container (VM 1)
    # Note: Host is set to localhost to satisfy Vite 6 preview host protection
    location / {
        proxy_pass http://127.0.0.1:3010;
        proxy_set_header Host localhost;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto $scheme;
    }
}
EOF

sudo rm -f /etc/nginx/sites-enabled/default
sudo ln -sf /etc/nginx/sites-available/openorg /etc/nginx/sites-enabled/openorg
sudo nginx -t && sudo systemctl reload nginx
```
*(Remember to replace `<VM2-IP>` with VM 2's actual LAN IP.)*

### 5.4 Install & Start ngrok (Persistent via `tmux`)
```bash
curl -sSL https://ngrok-agent.s3.amazonaws.com/ngrok.asc | sudo tee /etc/apt/trusted.gpg.d/ngrok.asc >/dev/null
echo "deb https://ngrok-agent.s3.amazonaws.com buster main" | sudo tee /etc/apt/sources.list.d/ngrok.list
sudo apt update && sudo apt install -y ngrok tmux

ngrok config add-authtoken <YOUR_NGROK_AUTHTOKEN>

# Start inside a detachable tmux session so it stays online after closing SSH
tmux new -s ngrok
ngrok http --url=<your-static-domain>.ngrok-free.dev 80
```
Press **`Ctrl+B`** then **`D`** to detach cleanly. Re-attach anytime with `tmux attach -t ngrok`.

---

## 6. Troubleshooting Notes

| Symptom | Cause | Fix |
| :--- | :--- | :--- |
| **`403 Forbidden` on `GET /`** via ngrok | Vite 6 `vite preview` blocks unrecognized `Host` headers. | Keep `proxy_set_header Host localhost;` inside Nginx `location /` and run `sudo systemctl reload nginx`. |
| **CORS error after editing VM 2 `.env`** | Existing Docker container still has the old env vars. | Run `docker compose up -d api` on VM 2 to recreate the container with updated `.env`. |
| **`ngrok` errors: `You specified 0 arguments`** | Missing target port at the end of the command. | Pass port `80`: `ngrok http --url=<your-static-domain>.ngrok-free.dev 80`. |
| **Mac cannot `ping` Windows VirtualBox host** | Windows Defender Firewall blocks incoming ICMP by default. | Run in Admin PowerShell: `netsh advfirewall firewall add rule name="Allow ICMPv4-In" protocol=icmpv4:8,any dir=in action=allow profile=private`. *(Not required for Bridged Linux VMs.)* |
| **Passwordless SSH from Mac** | Convenience for managing both VMs. | Run `ssh-keygen -t ed25519` (once) and `ssh-copy-id <vm-user>@<VM-IP>`. |
