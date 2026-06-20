#!/bin/sh

# Copyright (C) 2026 fortiss GmbH
# @author Rute C. Sofia – sofia@fortiss.org
# @version 1.0
# Start FIT IoT-LAB adapter

docker build --network host --pull=false . -t fitiot_adapter:1.0

if [ "$(docker ps -a --format "{{.Names}}" | grep -x fitiot_adapter)" = "fitiot_adapter" ]; then
  docker stop fitiot_adapter &>/dev/null
  docker rm -f fitiot_adapter &>/dev/null
fi

docker run --name fitiot_adapter -d --restart=always \
  --network host \
  --env-file ./.env \
  -v "$HOME/.ssh:/root/.ssh:ro" \
  -v "$HOME/.iotlabrc:/root/.iotlabrc:ro" \
  -t fitiot_adapter:1.0
