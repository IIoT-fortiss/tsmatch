#!/bin/bash

# Copyright (C) 2022 fortiss GmbH
# author Erkan Karabulut – {@link "karabulut@fortiss.org"}
# @version 1.0
# Stop mqtt broker

# stop broker container if it is running
if [[ "$(docker ps -a --format "{{.Names}}" | grep broker)" == "broker" ]]; then
  echo -e "$(date -u): Stopping broker container..."
  docker stop broker &>/dev/null
  docker rm -f broker &>/dev/null
  echo -e "$(date -u): broker container is stopped."
fi
