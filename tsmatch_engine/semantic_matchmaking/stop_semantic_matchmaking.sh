#!/bin/bash

# Copyright (C) 2022 fortiss GmbH
# author Erkan Karabulut – {@link "karabulut@fortiss.org"}
# @version 1.0
# stop semantic matchmaking module

# stop semantic_matchmaking container if it is running
if [[ "$(docker ps -a --format "{{.Names}}" | grep semantic_matchmaking)" == "semantic_matchmaking" ]]; then
  echo -e "$(date -u): Stopping semantic_matchmaking container..."
  docker stop semantic_matchmaking &>/dev/null
  docker rm -f semantic_matchmaking &>/dev/null
  echo -e "$(date -u): semantic_matchmaking container is stopped."
fi
