#!/bin/bash

# Copyright (C) 2022 fortiss GmbH
# author Erkan Karabulut – {@link "karabulut@fortiss.org"}
# @version 1.0
# stop thing discovery module

# stop thing_discovery container if it is running
if [[ "$(docker ps -a --format "{{.Names}}" | grep thing_discovery)" == "thing_discovery" ]]; then
  echo -e "$(date -u): Stopping thing_discovery container..."
  docker stop thing_discovery &>/dev/null
  docker rm -f thing_discovery &>/dev/null
  echo -e "$(date -u): thing_discovery container is stopped."
fi
