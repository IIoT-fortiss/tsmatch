#!/bin/bash

# Copyright (C) 2022 fortiss GmbH
# author Erkan Karabulut – {@link "karabulut@fortiss.org"}
# @version 1.0
# stop ontology interface module

# stop ontology_interface container if it is running
if [[ "$(docker ps -a --format "{{.Names}}" | grep ontology_interface)" == "ontology_interface" ]]; then
  echo -e "$(date -u): Stopping ontology_interface container..."
  docker stop ontology_interface &>/dev/null
  docker rm -f ontology_interface &>/dev/null
  echo -e "$(date -u): ontology_interface container is stopped."
fi
