#!/bin/sh

#ask for new ip
echo "enter the old ip adress which need to change"
read OLD_IP
NEW_IP=''$(ip addr show $(ip route | awk '/default/ { print $5 }') | grep "inet" | head -n 1 | awk '/inet/ {print $2}' | cut -d'/' -f1)'';
echo $NEW_IP

# for thing_discovery container
echo -e "\n$(date -u): Change for thing_discovery container..."
cd thing_discovery && sed -i "s/$OLD_IP/$NEW_IP/g" .env && cd ..

# for semantic_matchmaking container
echo -e "\n$(date -u): Change semantic_matchmaking container..."
cd tsmatch_engine/semantic_matchmaking &&  sed -i "s/$OLD_IP/$NEW_IP/g" .env && cd ../..

# for data_aggregation container
echo -e "\n$(date -u): Change data_aggregation container..."
cd tsmatch_engine/data_aggregation &&  sed -i "s/$OLD_IP/$NEW_IP/g" .env && cd ../..

# for ontology_interface container
echo -e "\n$(date -u): Change ontology_interface container..."
cd esi/ontology_interface &&  sed -i "s/$OLD_IP/$NEW_IP/g" .env && cd ../..

# for thing container
echo -e "\n$(date -u): Change service_registry container..."
cd thing/raspberry_pi/ &&  sed -i "s/$OLD_IP/$NEW_IP/g" .env && cd ../..
