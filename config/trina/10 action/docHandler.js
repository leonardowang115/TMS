// URI: /handler/doc/get?path={path}
httpHandlers.docGet = function($, httpRequest, httpResponse) {
  var path = httpRequest.getParameter('path');
  var doc = $.documentService.get(path);
  if (doc == null) {
    httpResponse.setStatus(Java.type("javax.servlet.http.HttpServletResponse").SC_NOT_FOUND);
  } else {
    httpResponse.setContentType(doc.getMime());
    httpResponse.setContentLengthLong(doc.getSize());
    httpResponse.setHeader('Content-Control', 'private,max-age=3600')
    var ByteArrayInputStream = Java.type("java.io.ByteArrayInputStream");
    Java.type("logwire.core.support.StreamUtil").copyStream(new ByteArrayInputStream(doc.getBytes()),httpResponse.getOutputStream());
  }
}
httpHandlers.docGet.user = 'DEFAULT.ADMIN'
httpHandlers.docGet.path = '/doc/get'
