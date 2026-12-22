#!/usr/bin/env bash
# Creates the Breath Dragon live server machine in YOUR Oracle Cloud account (Always Free: Ampere A1,
# 2 OCPUs, 12 GB). Run it in Oracle Cloud Shell (the >_ icon at the top of the Oracle console):
#   curl -sL https://raw.githubusercontent.com/jenniferevangelista-de/breath-dragon/main/deploy/oracle-create.sh | bash
# It only creates one machine, opens ports 80/443 for the https link, and prints the machine's public IP.
# The SSH key below is a PUBLIC key (a lock, not a secret): it lets the project maintainer log in to set up the game.
set -euo pipefail
KEY='ssh-ed25519 AAAAC3NzaC1lZDI1NTE5AAAAIBFpw34Oynz/7hiei1jE+5GCzNnWsojrp0MONwX83ZAT dragao-server'
C="${OCI_TENANCY:?Run this in Oracle Cloud Shell}"
say() { printf '\n🐉 %s\n' "$*"; }

say "Procurando a rede da sua conta..."
SUBNET=$(oci network subnet list -c "$C" --all --query 'data[?"prohibit-public-ip-on-vnic"==`false`] | [0].id' --raw-output 2>/dev/null || true)
if [ -z "$SUBNET" ] || [ "$SUBNET" = "null" ]; then
  say "Nenhuma rede pública encontrada: criando uma..."
  VCN=$(oci network vcn create -c "$C" --cidr-block 10.0.0.0/16 --display-name dragao-vcn --wait-for-state AVAILABLE --query 'data.id' --raw-output)
  IGW=$(oci network internet-gateway create -c "$C" --vcn-id "$VCN" --is-enabled true --wait-for-state AVAILABLE --query 'data.id' --raw-output)
  RT=$(oci network vcn get --vcn-id "$VCN" --query 'data."default-route-table-id"' --raw-output)
  oci network route-table update --rt-id "$RT" --force --route-rules "[{\"destination\":\"0.0.0.0/0\",\"networkEntityId\":\"$IGW\"}]" >/dev/null
  SUBNET=$(oci network subnet create -c "$C" --vcn-id "$VCN" --cidr-block 10.0.0.0/24 --display-name dragao-subnet --wait-for-state AVAILABLE --query 'data.id' --raw-output)
fi

say "Abrindo as portas 80 e 443 (o link https do jogo)..."
SL=$(oci network subnet get --subnet-id "$SUBNET" --query 'data."security-list-ids"[0]' --raw-output)
oci network security-list get --security-list-id "$SL" --query 'data."ingress-security-rules"' > /tmp/in.json
jq 'def camel: gsub("-(?<a>[a-z])"; .a|ascii_upcase);
    def k: walk(if type=="object" then with_entries(.key|=camel) else . end);
    (k) as $r
    | if any($r[]; .tcpOptions.destinationPortRange.min==443) then $r
      else $r + [{"protocol":"6","source":"0.0.0.0/0","isStateless":false,"tcpOptions":{"destinationPortRange":{"min":80,"max":80}}},
                 {"protocol":"6","source":"0.0.0.0/0","isStateless":false,"tcpOptions":{"destinationPortRange":{"min":443,"max":443}}}] end' /tmp/in.json > /tmp/new.json
oci network security-list update --security-list-id "$SL" --ingress-security-rules file:///tmp/new.json --force >/dev/null

IMG=$(oci compute image list -c "$C" --operating-system "Canonical Ubuntu" --operating-system-version "22.04" --shape VM.Standard.A1.Flex --sort-by TIMECREATED --query 'data[0].id' --raw-output)
echo "$KEY" > /tmp/dragao.pub

for try in $(seq 1 20); do
  for AD in $(oci iam availability-domain list -c "$C" --query 'data[].name' --raw-output | tr -d '[]",' ); do
    say "Criando a máquina (tentativa $try, $AD)..."
    if ID=$(oci compute instance launch -c "$C" --availability-domain "$AD" --shape VM.Standard.A1.Flex \
          --shape-config '{"ocpus":2,"memoryInGBs":12}' --image-id "$IMG" --subnet-id "$SUBNET" --assign-public-ip true \
          --display-name dragao --ssh-authorized-keys-file /tmp/dragao.pub --wait-for-state RUNNING \
          --query 'data.id' --raw-output 2>/tmp/err.txt); then
      IP=$(oci compute instance list-vnics --instance-id "$ID" --query 'data[0]."public-ip"' --raw-output)
      say "PRONTO! Copie e mande este número para o Claude:"
      printf '\n    IP = %s\n\n' "$IP"
      exit 0
    fi
    grep -qi "capacity" /tmp/err.txt && echo "   sem máquina livre agora, tentando de novo..." || { cat /tmp/err.txt; exit 1; }
  done
  sleep 30
done
say "A Oracle está sem máquina grátis livre agora (Out of capacity). Rode a mesma linha de novo mais tarde."
exit 1
