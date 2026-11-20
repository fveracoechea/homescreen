import { render } from "preact";
import { Backdrop } from "./backdrop";

const image =
  "data:image/svg+xml," +
  encodeURIComponent(
    '<svg xmlns="http://www.w3.org/2000/svg" width="1920" height="1080">' +
      '<rect width="1920" height="1080" fill="white"/></svg>',
  );

render(
  <Backdrop image={image} labelledBy="title" class="min-h-[36rem]">
    <h1 id="title">Bright banner artwork</h1>
  </Backdrop>,
  document.getElementById("app") ?? document.body,
);
