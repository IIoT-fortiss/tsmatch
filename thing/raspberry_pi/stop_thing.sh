#!/bin/bash

# Copyright (C) 2022 fortiss GmbH
# author Erkan Karabulut – {@link "karabulut@fortiss.org"}
# @version 1.0
# stop thing module

# stop thing container if it is running
if [[ "$(docker ps -a --format "{{.Names}}" | grep thing)" == "thing" ]]; then
  echo -e "$(date -u): Stopping thing container..."
  docker stop thing &>/dev/null
  docker rm -f thing &>/dev/null
  echo -e "$(date -u): thing container is stopped."
fi
