#!/usr/bin/env bash
# apply-all.sh — Deploy all Yashinu Colab k8s resources to k3s
# Run this script on the Ubuntu VM where k3s is installed.

set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"

echo "🚀 Deploying Yashinu Colab to k3s..."

echo ""
echo "1️⃣  Creating namespace..."
kubectl apply -f "$SCRIPT_DIR/namespace.yaml"

echo ""
echo "2️⃣  Creating secrets..."
kubectl apply -f "$SCRIPT_DIR/postgres-secret.yaml"

echo ""
echo "3️⃣  Setting up RBAC for code executor..."
kubectl apply -f "$SCRIPT_DIR/executor-rbac.yaml"

echo ""
echo "4️⃣  Deploying PostgreSQL StatefulSet..."
kubectl apply -f "$SCRIPT_DIR/postgres-statefulset.yaml"

echo ""
echo "5️⃣  Exposing PostgreSQL via NodePort..."
kubectl apply -f "$SCRIPT_DIR/postgres-nodeport.yaml"

echo ""
echo "⏳ Waiting for PostgreSQL pod to be ready..."
kubectl wait --for=condition=ready pod -l app=postgres -n yashinu --timeout=120s

echo ""
echo "✅ All resources deployed successfully!"
echo ""
echo "📋 Current state:"
kubectl get all -n yashinu
echo ""
echo "🔗 PostgreSQL is accessible at: <VM_IP>:30432"
echo "   Connection string: jdbc:postgresql://<VM_IP>:30432/codeplatform"
