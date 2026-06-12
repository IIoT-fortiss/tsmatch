/**
 * Redux reducer for MQTT broker connection status.
 */

const initialState = {
  connected: false,
};

const broker = (state = initialState, action) => {
  switch (action.type) {
    case 'BROKER_CONNECTED':
      return { connected: true };
    case 'BROKER_DISCONNECTED':
      return { connected: false };
    default:
      return state;
  }
};

export default broker;
