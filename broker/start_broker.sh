#!/bin/sh

docker build . -t broker:1.0
docker run --env-file ./.env -d -p 1883:1883 broker:1.0 --restart=always