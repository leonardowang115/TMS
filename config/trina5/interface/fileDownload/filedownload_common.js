function logmsg(msg) {
    common.getLogger("****************filedownload_common.js****************").info(msg);
}

httpHandlers.fileDownload = function($, httpRequest, httpResponse) {
    var code = httpRequest.getParameter('path');
    // 获取 DocumentService 对象
    var documentService = $.documentService;
    // 获取 Docuemnt 对象，其中参数 code 为文件代码
    var doc = documentService.get(code);
    if (doc == null) {
        httpResponse.setStatus(Java.type("javax.servlet.http.HttpServletResponse").SC_NOT_FOUND);
        return;
    }
    // 获取文件名
    var filename = doc.getFilename();
    logger.info("=========filename=========" + filename);
    // 获取以二进制数组表示的文件内容
    var bytes = doc.getBytes();
    httpResponse.setContentType(doc.getMime());
    httpResponse.setContentLengthLong(doc.getSize());
    httpResponse.setHeader("Content-Disposition", "attachment;filename="+filename);
    var ByteArrayInputStream = Java.type("java.io.ByteArrayInputStream");
    Java.type("logwire.core.support.StreamUtil").copyStream(new ByteArrayInputStream(doc.getBytes()), httpResponse.getOutputStream());
}
