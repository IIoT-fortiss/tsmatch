#!/bin/sh

docker build . -t broker:1.0
docker run -d --restart=always --env-file ./.env -p 1883:1883 -p 9001:9001 broker:1.0
