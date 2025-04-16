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


httpHandlers.podNoDownload = function ($, httpRequest, httpResponse) {
    var queryString = httpRequest.getQueryString();
    queryString = Java.type("java.net.URLDecoder").decode(queryString,"UTF-8");
    print('请求参数'+queryString);
    var rawCover=queryString.split("$")
    logger.info("=========rawcover=========" + rawCover);
    var pod_no_list = common.arrayList();
    for (var i=0;i<rawCover.length;i++) {
        pod_no_list.add(rawCover[i]);
    }
    logger.info("=========pod_no_list=========" + pod_no_list);

    var pod_list=$.queryService.select("tm_lw_pod_lotline").in("pod_no",pod_no_list).findAll("image_group","pod_no")
    logger.info("=========回单列表为=========" + common.toJson(pod_list));
    var pod_file_list=''
    pod_list.forEach(function (pod){
        var c = pod.image_group;
        if (!common.isNullOrEmpty(c)) {
            var files = c.split("|");
            var files_list = common.arrayList();
            for (var j = 0; j < files.length; j++) {
                var file = files[j].split("=");
                files_list.add(file[file.length-1])
            }

            for (var j = 0; j < files_list.length; j++) {
                if (pod_file_list == '') {
                    pod_file_list = files_list[j];
                } else {
                    pod_file_list +=  ","+files_list[j];
                }
            }
        }
    })
    var coverFiles = $.queryService.select("tm_doc_query").in("code",pod_file_list).findAll();
    print('得到的数据'+ coverFiles);
    if (coverFiles.length < 1) {
        httpResponse.setStatus(Java.type("javax.servlet.http.HttpServletResponse").SC_NOT_FOUND);
    } else {
        httpResponse.setContentType("application/x-msdownload" );
        // 下载的压缩文件名称 demo.zip 可修改
        httpResponse.setHeader("content-disposition", "attachment;filename=pod.zip");
        var ByteArrayInputStream = Java.type("java.io.ByteArrayInputStream");
        var ZipOutputStream = Java.type("org.apache.tools.zip.ZipOutputStream");
        var ZipEntry = Java.type("org.apache.tools.zip.ZipEntry");
        var zos = new ZipOutputStream(httpResponse.getOutputStream());
        for (var i=0;i<coverFiles.length;i++) {
            var pod_no=""
            pod_list.forEach(function (sp){
                if (sp.pod_file && sp.pod_file.indexOf(coverFiles[i].code)>=0){
                    if (common.isNullOrEmpty(bl_no)){
                        pod_no=sp.pod_no+"_"
                    }else if(bl_no.indexOf(sp.pod_no)>=0){
                        pod_no=pod_no
                    }else{
                        pod_no+=sp.pod_no+"_"
                    }
                }
            })
            var bytes = coverFiles[i].storage__data;
            if (common.isNullOrEmpty(bytes)) {
                continue;
            }
            var zet = new ZipEntry(pod_no+coverFiles[i].filename);
            zos.putNextEntry(zet);
            Java.type("logwire.core.support.StreamUtil").copyStream(new ByteArrayInputStream(bytes),zos);
            zos.setEncoding("gbk");
        }
        zos.close();
    }
}
httpHandlers.podNoDownload.auth=true
httpHandlers.podNoDownload.path='/oversea_pod_batch_download'
