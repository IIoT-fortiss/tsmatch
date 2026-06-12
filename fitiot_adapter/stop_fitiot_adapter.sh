#!/bin/bash

# Copyright (C) 2026 fortiss GmbH
# @author Rute C. Sofia – sofia@fortiss.org
# @version 1.0
# Stop FIT IoT-LAB adapter

if [[ "$(docker ps -a --format "{{.Names}}" | grep fitiot_adapter)" == "fitiot_adapter" ]]; then
  echo -e "$(date -u): Stopping fitiot_adapter container..."
  docker stop fitiot_adapter &>/dev/null
  docker rm -f fitiot_adapter &>/dev/null
  echo -e "$(date -u): fitiot_adapter container is stopped."
fi
