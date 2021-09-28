const express = require('express');
const app = express();
const fs = require('fs')
const mqtt = require('mqtt')

const client = mqtt.connect(process.env.BROKER_URL, {
    username: process.env.BROKER_USERNAME,
    password: process.env.BROKER_PASSWORD,
});

client.on('connect', function () {
    console.log("Connected to the MQTT broker successfully: ", process.env.BROKER_URL)
});

app.get('/', function (req, res) {
    fs.readdir('./files', (err, files) => {
        if (err) {
            res.send({
                result: false
            });
            return;
        }

        let file = files[Math.floor(Math.random() * files.length)];
        fs.readFile('./files/' + file, 'utf8', (err, data) => {
            if (err) {
                res.send({
                    result: false
                });
                return
            }
            client.publish(process.env.PARSED_SERVICE_REQUEST_TOPIC, data);
        });
    });

    res.send({
        result: true
    });
})

let server = app.listen(8000, function () {
    let port = server.address().port

    console.log("Example app listening at port %s.", port)
})
