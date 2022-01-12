#!/bin/sh

docker build . -t connector_api:1.0
docker run -p 3003:3003 -p 3004:3004 -d --restart=always --name connector_api connector_api:1.0
