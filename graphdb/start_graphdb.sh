#!/bin/bash

# Copyright (C) 2022 fortiss GmbH
# author Erkan Karabulut – {@link "karabulut@fortiss.org"}
# @version 1.0
# stop graphdb container

docker run \
  --name neo4j_graphdb \
  -d --restart always \
  --publish=7474:7474 --publish=7687:7687 \
  --volume=$HOME/neo4j/data:/data \
  --env NEO4J_AUTH=tsmatchdemouser/tsmatchdemouser \
  neo4j:latest

# activate apoc* libraries
docker exec -it neo4j_graphdb bash -c 'mv labs/apoc* plugins/ && neo4j restart'

