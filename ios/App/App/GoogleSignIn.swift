import AppAuth
import AuthenticationServices
import Capacitor

/// Google's sign-in, for the page of the app alone, which calls it by src/shell/google.ts: the
/// system's own window, by AppAuth, with PKCE and Google's client for iOS, which has no secret. The
/// page gets Google's ID token and access token of this one sign-in and gives them to the sign-in
/// service, which checks them and holds the session; nothing of Google's is kept here, the refresh
/// token least.
final class GoogleSignIn: CAPPlugin, CAPBridgedPlugin {
    let identifier = "GoogleSignIn"
    let jsName = "GoogleSignIn"
    let pluginMethods = [CAPPluginMethod(#selector(open(_:)), returnType: .promise)]

    private static let google = OIDServiceConfiguration(
        authorizationEndpoint: URL(string: "https://accounts.google.com/o/oauth2/v2/auth")!,
        tokenEndpoint: URL(string: "https://oauth2.googleapis.com/token")!
    )
    private static let suffix = ".apps.googleusercontent.com"

    /// The window now open: AppAuth closes it once nobody holds this.
    private var flow: OIDExternalUserAgentSession?

    @objc func open(_ call: CAPPluginCall) {
        DispatchQueue.main.async { self.present(call) }
    }

    private func present(_ call: CAPPluginCall) {
        guard flow == nil else { return Self.refuse(call, "window-closed") }
        let client = Bundle.main.object(forInfoDictionaryKey: "GoogleClientID") as? String ?? ""
        guard client.hasSuffix(Self.suffix),
              let back = URL(string: "com.googleusercontent.apps.\(client.dropLast(Self.suffix.count)):/oauthredirect")
        else { return Self.refuse(call, "no-client") }
        guard let controller = bridge?.viewController else { return Self.refuse(call, "no-window") }
        // The account is asked every time: the window shares Safari's sign-in, and on a family's iPad
        // whoever is signed in there would sign in here with no question.
        var parameters = ["prompt": "select_account"]
        if let language = call.getString("language") { parameters["hl"] = language }
        let request = OIDAuthorizationRequest(
            configuration: Self.google,
            clientId: client,
            scopes: [OIDScopeOpenID, OIDScopeEmail, OIDScopeProfile],
            redirectURL: back,
            responseType: OIDResponseTypeCode,
            additionalParameters: parameters
        )
        flow = OIDAuthorizationService.present(request, presenting: controller) { answer, error in
            DispatchQueue.main.async {
                self.flow = nil
                guard let answer else { return Self.refuse(call, Self.code(of: error)) }
                self.exchange(answer, for: call)
            }
        }
    }

    /// The code of Google's answer changed for its tokens, by the request AppAuth makes with PKCE.
    /// The answer is read here and not by AppAuth, which refuses a token issued more than ten minutes
    /// from the device's own time: on a device whose clock is wrong nobody could ever sign in, while
    /// the sign-in service checks the token itself, its signature, client and time, by its own clock.
    private func exchange(_ answer: OIDAuthorizationResponse, for call: CAPPluginCall) {
        guard let request = answer.tokenExchangeRequest() else { return Self.refuse(call, "no-tokens") }
        let nonce = answer.request.nonce
        let session = URLSession(configuration: .ephemeral)
        session.dataTask(with: request.urlRequest()) { data, _, error in
            guard error == nil, let data else { return Self.refuse(call, "no-network") }
            let said = (try? JSONSerialization.jsonObject(with: data)) as? [String: Any] ?? [:]
            guard let idToken = said["id_token"] as? String, let accessToken = said["access_token"] as? String else {
                let refusal = said["error"] as? String ?? "no-tokens"
                let client = ["invalid_client", "unauthorized_client"].contains(refusal)
                return Self.refuse(call, client ? "client-refused" : refusal)
            }
            guard OIDIDToken(idTokenString: idToken)?.nonce == nonce else {
                return Self.refuse(call, "another-token")
            }
            call.resolve(["idToken": idToken, "accessToken": accessToken])
        }.resume()
        session.finishTasksAndInvalidate()
    }

    private static func refuse(_ call: CAPPluginCall, _ code: String) {
        call.reject("the sign-in did not go through", code)
    }

    /// The code the page reads an error of the window by; one it does not know only names what went
    /// wrong.
    private static func code(of error: Error?) -> String {
        guard let error = error as NSError? else { return "no-window" }
        switch (error.domain, error.code) {
        case (OIDGeneralErrorDomain, OIDErrorCode.userCanceledAuthorizationFlow.rawValue):
            // AppAuth says so of every end of the window with no answer, one never shown too.
            let system = error.userInfo[NSUnderlyingErrorKey] as? NSError
            let closed = system == nil || system?.code == ASWebAuthenticationSessionError.canceledLogin.rawValue
            return closed ? "window-closed" : "no-window"
        case (OIDOAuthAuthorizationErrorDomain, OIDErrorCodeOAuth.accessDenied.rawValue):
            return "window-closed"
        default:
            return "\(error.domain) \(error.code)"
        }
    }
}
