/**
 * 下载附件接口
 * @param $
 * @param httpRequest
 * @param httpResponse
 */
var BASE64Decoder = Java.type("sun.misc.BASE64Decoder");
var BASE64Encoder = Java.type("sun.misc.BASE64Encoder");
var FileOutputStream = Java.type("java.io.FileOutputStream");
var FileInputStream = Java.type("java.io.FileInputStream");
var BufferedOutputStream = Java.type("java.io.BufferedOutputStream")
var Document = Java.type("logwire.web.service.document.Document");


/**
 * 下载单个文件
 */
httpHandlers.download_file = function ($, httpRequest, httpResponse) {
    var message = "";
    var data = "";
    var success = true;
    var code = httpRequest.getParameter("key");
    var sql = "select code,filename from tri_document where code=?";
    var fileList = $.jdbcTemplate.queryForList(sql, code);
    try {
        if (fileList.size() < 1) {
            var objFile = new Object({ "message": common.messageTransport($, "common.message.file_not_exist", "文件不存在"), success: false, data: "" });
            httpResponse.getWriter().print(common.toJson(objFile));
            httpResponse.getWriter().close();
            httpResponse.getWriter().flush();
            return;
        }
        var filename = fileList[0].FILENAME;
        var imageStrem = $.getDocumentService().get(code).getBytes();
        httpResponse.addHeader("Content-Disposition", "attachment;filename=" + new java.lang.String(filename.getBytes("utf-8"), 'ISO8859-1'));
        httpResponse.setContentType("application/octet-stream");
        httpResponse.getOutputStream().write(imageStrem);
        httpResponse.getOutputStream().flush();
        httpResponse.getOutputStream().close();
    } catch (e) {
        var objFile = new Object({ "message": e.message, success: false, data: "" })
        httpResponse.getWriter().print(common.toJson(objFile));
        httpResponse.getWriter().close();
        httpResponse.getWriter().flush();
        return;
    }

}
//调用示例：http://127.0.0.1:8080/handler/download_file?key=7567dd40ff904853cb3c89dd832654cb52229edc.xlsx
httpHandlers.download_file.path = "/download_file";

/**
 * 下载多个文件，支持用key传多个文件，还可传参数file_name用于zip压缩包的文件名
 */
httpHandlers.download_file_list = function ($, httpRequest, httpResponse) {
    var message = "";
    var data = "";
    var success = true;
    var codes = httpRequest.getParameterValues("key");
    // common.logmsg("codes.length = " + codes.length);
    var file_name = httpRequest.getParameter("file_name");
    try {
        var fileList = new Array;
        var codeList = new Array;
        var tempFilename = "";
        for (var i = 0; i < codes.length; i++) {
            var code = codes[i];
            var sql = "select code,filename from tri_document where code=?";
            var files = $.jdbcTemplate.queryForList(sql, code);
            if (files != null && files.length > 0) {
                fileList[fileList.length] = files[0];
                codeList[codeList.length] = files[0].code;
                if (i == 0) { //只要第一个文件列
                    tempFilename = files[0].filename;
                }
            }
        };
        if (fileList.length < 1) {
            var objFile = new Object({ "message": common.messageTransport($, "common.message.file_not_exist", "文件不存在"), success: false, data: "" });
            httpResponse.getWriter().print(common.toJson(objFile));
            httpResponse.getWriter().close();
            httpResponse.getWriter().flush();
            return;
        }
        var filename = new Date().getTime() + ".zip";
        //如果只有一个文件，直接下载原文件，名字也是原文件名
        if (fileList.length == 1) {
            filename = tempFilename;
        } else {
            if (file_name != null) { //如果有多个文件，且传了参数file_name，就直接用这个名字+.zip
                filename = file_name + ".zip";
            } else {
                filename = new Date().getTime() + ".zip";
            }
        }
        httpResponse.addHeader("Content-Disposition", "attachment;filename=" + new java.lang.String(filename.getBytes("utf-8"), 'ISO8859-1'));
        httpResponse.setContentType("application/octet-stream");
        if (fileList.length == 1) {
            var fileStream = $.getDocumentService().get(codeList[0]).getBytes();
            httpResponse.getOutputStream().write(fileStream);
        } else {
            $.getDocumentService().zipToStream(codeList, httpResponse.getOutputStream());
        }
        httpResponse.getOutputStream().flush();
        httpResponse.getOutputStream().close();
    } catch (e) {
        var objFile = new Object({ "message": e.message, success: false, data: "" })
        httpResponse.getWriter().print(common.toJson(objFile));
        httpResponse.getWriter().close();
        httpResponse.getWriter().flush();
        return;
    }
}

//使用示例： http://127.0.0.1:8080/handler/download_file_list?key=7567dd40ff904853cb3c89dd832654cb52229edc.xlsx&key=5ed72b6a8b3f8de4e0ce108cad4060bddb9e5435.xlsx
httpHandlers.download_file_list.path = "/download_file_list";

