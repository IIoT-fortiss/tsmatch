#!/bin/bash

# Copyright (C) 2022 fortiss GmbH
# author Erkan Karabulut – {@link "karabulut@fortiss.org"}
# @version 1.0
# stop esi module

# stop esi container if it is running
if [[ "$(docker ps -a --format "{{.Names}}" | grep esi)" == "esi" ]]; then
  echo -e "$(date -u): Stopping esi container..."
  docker stop esi &>/dev/null
  docker rm -f esi &>/dev/null
  echo -e "$(date -u): esi container is stopped."
fi
