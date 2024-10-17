httpHandlers.tmsShipmentDownload = function ($, httpRequest, httpResponse) {
    var queryString = httpRequest.getQueryString();
    queryString = Java.type("java.net.URLDecoder").decode(queryString,"UTF-8");
    print('请求参数'+queryString);
    //var ids = queryString.split('=')[1];
    /*var total=queryString.split("$").length
    for (var m = 0; m < total-1; m++) {
        queryString=queryString.replace("$", "|")
    }
    logger.info("===total为"+total)
    logger.info("===queryString为"+queryString)
    // 一个图片组件中 可能传了多张图片
    //var rawCover = $.queryService.select("lw_pod").in("pod_no",ids).findAll();
    var rawCover = $.queryService.select("tms_shipment").eq("pod_file",queryString).findAll();
    print('长度为'+rawCover.length);
    if (rawCover.length < 1) {
        httpResponse.setStatus(Java.type("javax.servlet.http.HttpServletResponse").SC_NOT_FOUND);
    }*/
    var rawCover=queryString.split("$")
    logger.info("=========rawcover=========" + rawCover);
    var shipment_gid_list = common.arrayList();
    for (var i=0;i<rawCover.length;i++) {
        shipment_gid_list.add(rawCover[i]);
    }
    logger.info("=========shipment_gid_list=========" + shipment_gid_list);

    var shipment_list=$.queryService.select("tms_shipment").in("shipment_gid",shipment_gid_list).findAll("pod_file","bl_no")
    logger.info("=========运单列表为=========" + common.toJson(shipment_list));
    var pod_file_list=''
    shipment_list.forEach(function (shipment){
        var c = shipment.pod_file;
        if (!_isNullOrEmpty(c)) {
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
    var coverFiles = $.queryService.select("docQuery").in("code",pod_file_list).findAll();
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
            var bl_no=""
            shipment_list.forEach(function (sp){
                if (sp.pod_file && sp.pod_file.indexOf(coverFiles[i].code)>=0){
                    if (common.isNullOrEmpty(bl_no)){
                        bl_no=sp.bl_no+"_"
                    }else if(bl_no.indexOf(sp.bl_no)>=0){
                        bl_no=bl_no
                    }else{
                        bl_no+=sp.bl_no+"_"
                    }
                }
            })
            var bytes = coverFiles[i].storage__data;
            if (_isNullOrEmpty(bytes)) {
                continue;
            }
            var zet = new ZipEntry(bl_no+coverFiles[i].filename);
            zos.putNextEntry(zet);
            Java.type("logwire.core.support.StreamUtil").copyStream(new ByteArrayInputStream(bytes),zos);
            zos.setEncoding("gbk");
        }
        zos.close();
    }
}
httpHandlers.tmsShipmentDownload.auth=true
httpHandlers.tmsShipmentDownload.path='/tms_shipment_pod_download'
