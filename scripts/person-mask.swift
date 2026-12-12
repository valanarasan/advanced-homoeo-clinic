// Writes a soft person mask (white = person) for a photo, using Apple's Vision person segmentation.
// Usage: swift scripts/person-mask.swift <input.jpg> <mask.png>
import Foundation
import Vision
import CoreImage
import ImageIO
import UniformTypeIdentifiers

let args = CommandLine.arguments
guard args.count == 3 else { print("usage: person-mask <input> <mask.png>"); exit(2) }
let input = URL(fileURLWithPath: args[1]), output = URL(fileURLWithPath: args[2])

guard let src = CGImageSourceCreateWithURL(input as CFURL, nil),
      let image = CGImageSourceCreateImageAtIndex(src, 0, nil) else { print("cannot read image"); exit(1) }

let request = VNGeneratePersonSegmentationRequest()
request.qualityLevel = .accurate
request.outputPixelFormat = kCVPixelFormatType_OneComponent8
try VNImageRequestHandler(cgImage: image, options: [:]).perform([request])
guard let mask = request.results?.first?.pixelBuffer else { print("no person found"); exit(1) }

// scale the mask up to the photo's size
var ci = CIImage(cvPixelBuffer: mask)
ci = ci.transformed(by: CGAffineTransform(scaleX: CGFloat(image.width) / ci.extent.width, y: CGFloat(image.height) / ci.extent.height))
let ctx = CIContext()
guard let out = ctx.createCGImage(ci, from: CGRect(x: 0, y: 0, width: image.width, height: image.height), format: .L8, colorSpace: CGColorSpaceCreateDeviceGray()),
      let dest = CGImageDestinationCreateWithURL(output as CFURL, UTType.png.identifier as CFString, 1, nil) else { print("cannot write"); exit(1) }
CGImageDestinationAddImage(dest, out, nil)
CGImageDestinationFinalize(dest)
print("mask \(image.width)x\(image.height) -> \(output.path)")
