#!/bin/bash

# Copyright (C) 2022 fortiss GmbH
# author Erkan Karabulut – {@link "karabulut@fortiss.org"}
# @version 1.0
# stop data aggregation module

# stop data_aggregation container if it is running
if [[ "$(docker ps -a --format "{{.Names}}" | grep data_aggregation)" == "data_aggregation" ]]; then
  echo -e "$(date -u): Stopping data_aggregation container..."
  docker stop data_aggregation &>/dev/null
  docker rm -f data_aggregation &>/dev/null
  echo -e "$(date -u): data_aggregation container is stopped."
fi
