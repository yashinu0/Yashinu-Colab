#!/bin/bash

# ==============================================================================
# SCRIPT D'INITIALISATION DE LA VM UBUNTU SERVER (A à Z)
# Projet : Plateforme d'Exécution de Code Distribuée
# ==============================================================================

echo "=================================================="
echo "1. Mise à jour du système & Outils essentiels..."
echo "=================================================="
sudo apt update && sudo apt upgrade -y
sudo apt install -y curl wget git htop net-tools apt-transport-https ca-certificates gnupg lsb-release

echo "=================================================="
echo "2. Installation de Docker..."
echo "=================================================="
# Téléchargement et installation via le script officiel Docker
curl -fsSL https://get.docker.com | sh

# Ajout de l'utilisateur courant au groupe docker pour éviter d'utiliser 'sudo' à chaque fois
sudo usermod -aG docker $USER

echo "=================================================="
echo "3. Installation de K3s (Kubernetes)..."
echo "=================================================="
# Installation de K3s avec les permissions appropriées pour le fichier kubeconfig
curl -sfL https://get.k3s.io | sh -s - --write-kubeconfig-mode 644

# Attendre que K3s démarre
sleep 10

echo "=================================================="
echo "4. Configuration de kubectl pour l'utilisateur..."
echo "=================================================="
mkdir -p $HOME/.kube
sudo cp /etc/rancher/k3s/k3s.yaml $HOME/.kube/config
sudo chown $USER:$USER $HOME/.kube/config
export KUBECONFIG=$HOME/.kube/config
echo 'export KUBECONFIG=$HOME/.kube/config' >> $HOME/.bashrc

echo "=================================================="
echo "5. Création du Namespace Kubernetes du projet..."
echo "=================================================="
kubectl create namespace code-executor || echo "Namespace code-executor existe déjà"

echo "=================================================="
echo "6. Lancement de PostgreSQL (Docker dev)..."
echo "=================================================="
# Lance PostgreSQL en arrière-plan sur le port 5432
docker run -d \
  --name codeplatform-db-dev \
  -e POSTGRES_DB=codeplatform \
  -e POSTGRES_USER=codeplatform \
  -e POSTGRES_PASSWORD=dev_password_123 \
  -p 5432:5432 \
  --restart unless-stopped \
  postgres:16-alpine

echo "=================================================="
echo "7. Informations réseau de la VM..."
echo "=================================================="
echo "Voici l'adresse IP de ta VM à reporter dans application.yml :"
ip addr show | grep -E 'inet .*global' | awk '{print $2}' | cut -d/ -f1
echo "=================================================="
echo "Vérification de l'état du cluster Kubernetes :"
kubectl get nodes
echo "=================================================="
echo "Installation terminée ! Veuillez fermer votre terminal et vous reconnecter (ou lancer 'newgrp docker') pour activer les droits Docker."
