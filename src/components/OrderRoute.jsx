import { useLayoutEffect, useRef } from "react";

export default function OrderRoute({ stage, city }) {
  const canvas = useRef(null);
  useLayoutEffect(() => {
    const node = canvas.current;
    const pen = node.getContext("2d");
    if (!pen) return;
    const width = node.width, height = node.height;
    pen.fillStyle = "#ebe5db";
    pen.fillRect(0, 0, width, height);
    pen.fillStyle = "#d7ddcd";
    pen.fillRect(0, 0, 168, 92);
    pen.fillRect(615, 182, 185, 68);

    function line(points, color, thickness) {
      pen.beginPath();
      points.forEach(([x, y], index) => index ? pen.lineTo(x, y) : pen.moveTo(x, y));
      pen.lineJoin = "round";
      pen.lineCap = "round";
      pen.strokeStyle = color;
      pen.lineWidth = thickness;
      pen.stroke();
    }
    for (let x = -120; x < width + 140; x += 37) {
      line([[x, 0], [x + 34, 72], [x - 11, 162], [x + 28, height]], "#c5bcaf", 1.4);
    }
    for (let y = -90; y <= height; y += 21) {
      line([[0, y], [182, y - 13], [335, y + 23], [526, y - 6], [800, y + 40]], "#c5bcaf", 1.4);
    }
    line([[507, -10], [517, 62], [468, 128], [496, 200], [470, 260]], "#c4d4d3", 21);
    const route = [[75, 189], [195, 154], [288, 169], [411, 105], [557, 121], [707, 56]];
    line(route, "#fffaf1", 13);
    line(route, "#aa9c8f", 5);
    const pointIndex = [0, 1, 3, 4, 5][stage];
    line(route.slice(0, pointIndex + 1), "#c83708", 5);
    const current = route[pointIndex];
    for (const [point, color] of [[route[0], "#171612"], [route.at(-1), "#171612"], [current, "#c83708"]]) {
      pen.beginPath();
      pen.arc(...point, 9, 0, 2 * Math.PI);
      pen.fillStyle = color;
      pen.fill();
      pen.lineWidth = 4;
      pen.strokeStyle = "#fffaf1";
      pen.stroke();
    }
  }, [stage]);
  return <figure className="order-route">
    <canvas ref={canvas} width="800" height="250" aria-hidden="true" />
    <figcaption>Illustrative route · {city}</figcaption>
  </figure>;
}
