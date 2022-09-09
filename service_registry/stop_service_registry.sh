#!/bin/bash

# Copyright (C) 2022 fortiss GmbH
# author Erkan Karabulut – {@link "karabulut@fortiss.org"}
# @version 1.0
# stop service registry module

# stop service_registry container if it is running
if [[ "$(docker ps -a --format "{{.Names}}" | grep service_registry)" == "service_registry" ]]; then
  echo -e "$(date -u): Stopping service_registry container..."
  docker stop service_registry &>/dev/null
  docker rm -f service_registry &>/dev/null
  echo -e "$(date -u): service_registry container is stopped."
fi
