// Prints the four corners of the document in a photo, found by Apple Vision, as JSON pixel coordinates
// (top-left, top-right, bottom-right, bottom-left in the photo's own orientation, origin top-left).
// Usage: swift scripts/doc-corners.swift <photo>
import Foundation
import Vision
import ImageIO

guard CommandLine.arguments.count == 2,
      let src = CGImageSourceCreateWithURL(URL(fileURLWithPath: CommandLine.arguments[1]) as CFURL, nil),
      let image = CGImageSourceCreateImageAtIndex(src, 0, nil) else { print("usage: doc-corners <photo>"); exit(2) }
let W = Double(image.width), H = Double(image.height)
let handler = VNImageRequestHandler(cgImage: image, options: [:])

func px(_ p: CGPoint) -> [Double] { [(p.x * W).rounded(), ((1 - p.y) * H).rounded()] }   // Vision's origin is bottom-left
func out(_ name: String, _ o: VNRectangleObservation) {
  let pts = [o.topLeft, o.topRight, o.bottomRight, o.bottomLeft].map(px)
  print("{\"by\":\"\(name)\",\"confidence\":\(o.confidence),\"corners\":\(pts)}")
}

let doc = VNDetectDocumentSegmentationRequest()
try handler.perform([doc])
if let o = doc.results?.first { out("document", o) }

let rect = VNDetectRectanglesRequest()
rect.maximumObservations = 6; rect.minimumSize = 0.3; rect.minimumConfidence = 0.3
rect.minimumAspectRatio = 0.4; rect.maximumAspectRatio = 1; rect.quadratureTolerance = 20
try handler.perform([rect])
for o in rect.results ?? [] { out("rectangle", o) }
