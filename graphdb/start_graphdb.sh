#!/bin/bash

# Copyright (C) 2022 fortiss GmbH
# author Erkan Karabulut – {@link "karabulut@fortiss.org"}
# @version 1.0
# stop graphdb container

docker run \
  --name neo4j_graphdb \
  -d --restart always \
  -v $HOME/Documents/tsmatch/graphdb/apoc.conf:/var/lib/neo4j/conf/apoc.conf \
  --publish=7474:7474 --publish=7687:7687 \
  --volume=$HOME/neo4j/data:/data \
  --env NEO4J_AUTH=neo4j/tsmatchdemouser \
  --env NEO4J_dbms_jvm_additional="-XX:-UseContainerSupport" \
  neo4j:4.4.2

# activate apoc* libraries
docker exec -i neo4j_graphdb bash -c 'mv labs/apoc* plugins/ && neo4j restart'

