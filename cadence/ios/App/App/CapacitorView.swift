import SwiftUI
import StoreKit
import Capacitor

public struct CapacitorView: UIViewControllerRepresentable {
    public func makeUIViewController(context: Context) -> CAPBridgeViewController {
        OrcaViewController()
    }

    public func updateUIViewController(_ vc: CAPBridgeViewController, context: Context) {}
}

/// Eigene Brücke zwischen App und iPhone
class OrcaViewController: CAPBridgeViewController {
    override open func capacitorDidLoad() {
        bridge?.registerPluginInstance(BewertungPlugin())
    }
}

/// Bittet Apple um das Bewertungsfenster. Ob es erscheint, entscheidet Apple, höchstens dreimal im Jahr.
@objc(BewertungPlugin)
class BewertungPlugin: CAPPlugin, CAPBridgedPlugin {
    let identifier = "BewertungPlugin"
    let jsName = "Bewertung"
    let pluginMethods: [CAPPluginMethod] = [
        CAPPluginMethod(name: "fragen", returnType: CAPPluginReturnPromise)
    ]

    @objc func fragen(_ call: CAPPluginCall) {
        Task { @MainActor in
            let szene = UIApplication.shared.connectedScenes
                .compactMap { $0 as? UIWindowScene }
                .first { $0.activationState == .foregroundActive }
            if let szene { AppStore.requestReview(in: szene) }
            call.resolve()
        }
    }
}
