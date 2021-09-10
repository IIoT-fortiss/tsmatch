#!/bin/bash

docker run \
  -d --restart always \
  --publish=7474:7474 --publish=7687:7687 \
  --volume=$HOME/neo4j/data:/data \
  --env NEO4J_AUTH=neo4j/iiotlabadmin \
  neo4j:latest
