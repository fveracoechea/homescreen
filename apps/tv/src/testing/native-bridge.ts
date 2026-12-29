import "./dom";

interface NativeRequest {
  uri: string;
  parameters: string;
}

export function installNativeBridge(reply: (request: NativeRequest) => object) {
  const requests: NativeRequest[] = [];
  Object.assign(window, {
    PalmSystem: {},
    PalmServiceBridge: class {
      onservicecallback = (_message: string) => {};

      call(uri: string, parameters: string) {
        const request = { uri, parameters };
        requests.push(request);
        this.onservicecallback(JSON.stringify(reply(request)));
      }

      cancel() {}
    },
  });
  return requests;
}
