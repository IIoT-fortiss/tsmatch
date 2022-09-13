#!/bin/bash

# stop containers if they are already running
chmod +x stop_tsmatch.sh
./stop_tsmatch.sh

# run broker container
echo -e "\n$(date -u): Running broker container..."
cd broker && ./start_broker.sh && cd ..

# run neo4j_graphdb container
echo -e "\n$(date -u): Running neo4j_graphdb container..."
cd graphdb && ./start_graphdb.sh && cd ..

# run thing_discovery container
echo -e "\n$(date -u): Running thing_discovery container..."
cd tsmatch_engine/thing_discovery && ./start_thing_discovery.sh && cd ../..

# run semantic_matchmaking container
echo -e "\n$(date -u): Running semantic_matchmaking container..."
cd tsmatch_engine/semantic_matchmaking && ./start_semantic_matchmaking.sh && cd ../..

# run data_aggregation container
echo -e "\n$(date -u): Running data_aggregation container..."
cd tsmatch_engine/data_aggregation && ./start_data_aggregation.sh && cd ../..

# run esi container
echo -e "\n$(date -u): Running esi container..."
cd esi && ./start_esi.sh && cd ..

# run ontology_interface container
echo -e "\n$(date -u): Running ontology_interface container..."
cd esi/ontology_interface && ./start_ontology_interface.sh && cd ../..

# run ontology_interface container
echo -e "\n$(date -u): Running service_registry container..."
cd service_registry && ./start_service_registry.sh && cd ..
