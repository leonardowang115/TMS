function logmsg(msg) {
  common.getLogger("****************fileZipToStream.js****************").info(msg);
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

httpHandlers.filesZipToStreamDownload = function($, httpRequest, httpResponse) {
  var path = httpRequest.getContextPath();
  var basePath = httpRequest.getScheme()+"://"+httpRequest.getServerName()+":"+httpRequest.getServerPort()+path;
  logger.info("=========path=========" + path);
  logger.info("=========basePath=========" + basePath);

  var queryString = httpRequest.getQueryString();
  logger.info("=========queryString=========" + queryString);
  //截取参数
  var order_base_xid = queryString.substr(3);
  logger.info("=========order_base_xid=========" + order_base_xid);

  var docs = common.arrayList();
  var data = $.queryService.select("order_base").eq("order_base_xid", order_base_xid).findAll();

  var file_name = data[0].order_base_xid
  var content_disposition = "attachment;filename=" + file_name + ".zip"
      //此句设置附件下载的文件名
  httpResponse.setHeader("content-disposition", content_disposition);
  //docs里存放的是文件code 即文件类型的字段存储的值
  // docs.add(data[0].file_name1);
  //账单文件多个
  if (!common.isNullOrEmpty(data[0].image_group)) {

      if (data[0].image_group.indexOf("|") < 0) {
          docs.add(data[0].image_group)
      } else {
          var image_groups = data[0].image_group.split("|");
          for (var i = 0; i < image_groups.length; i++) {
              docs.add(image_groups[i]);
          }
      }
  }
  // throw common.toJson(docs)
  logger.info("=========docsdocsdocsdocs=========" + common.toJson(docs));

  $.getDocumentService().zipToStream(docs, httpResponse.getOutputStream())
}
