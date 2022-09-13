#!/bin/bash

# Copyright (C) 2022 fortiss GmbH
# author Erkan Karabulut – {@link "karabulut@fortiss.org"}
# @version 1.0
# stop graphdb container

# stop neo4j_graphdb container if it is running
if [[ "$(docker ps -a --format "{{.Names}}" | grep neo4j_graphdb)" == "neo4j_graphdb" ]]; then
  echo -e "$(date -u): Stopping neo4j_graphdb container..."
  docker stop neo4j_graphdb &>/dev/null
  docker rm -f neo4j_graphdb &>/dev/null
  echo -e "$(date -u): neo4j_graphdb container is stopped."
fi
