#!/bin/bash

# Copyright (C) 2022 fortiss GmbH
# author Erkan Karabulut – {@link "karabulut@fortiss.org"}
# @version 1.0
# stop efpf connector module

# stop rabbitmq_connector container if it is running
if [[ "$(docker ps -a --format "{{.Names}}" | grep rabbitmq_connector)" == "rabbitmq_connector" ]]; then
  echo -e "$(date -u): Stopping rabbitmq_connector container..."
  docker stop rabbitmq_connector &>/dev/null
  docker rm -f rabbitmq_connector &>/dev/null
  echo -e "$(date -u): rabbitmq_connector container is stopped."
fi
