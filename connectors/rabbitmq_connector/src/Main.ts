/**
 * Copyright (C) 2022 fortiss GmbH
 * @author Erkan Karabulut – {@link "karabulut@fortiss.org"}
 * @version 1.0
 * Creates an MQTT client to connect the EFPF broker and
 * connects EFPF broker to the IIoT Lab Gateway
 */

import TSMatchConnector from "./TSMatchConnector";
import EFPFConnector from "./EFPFConnector";


// create tsmatch and efpf connectors
let tsmatchConnector = new TSMatchConnector();
let efpfConnector = new EFPFConnector();

// bind connectors to each other
tsmatchConnector.setEfpfConnector(efpfConnector);
efpfConnector.setTSMatchConnector(tsmatchConnector);
