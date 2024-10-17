httpHandlers.tmsCostDownload = function ($, httpRequest, httpResponse) {
    var queryString = httpRequest.getQueryString();
    queryString = Java.type("java.net.URLDecoder").decode(queryString,"UTF-8");
    print('请求参数'+queryString);
    var rawCover=queryString.split("$")
    logger.info("=========rawcover=========" + rawCover);
    var shipment_gid_list = common.arrayList();
    for (var i=0;i<rawCover.length;i++) {
        shipment_gid_list.add(rawCover[i]);
    }
    logger.info("=========shipment_gid_list=========" + shipment_gid_list);

    var settlement_cost_list=$.queryService.select("tms_settlement_cost").in("shipment_gid",shipment_gid_list).findAll("cost_file")
    logger.info("=========运单列表为=========" + common.toJson(settlement_cost_list));
    var cost_file_list=''
    settlement_cost_list.forEach(function (settlement_cost){
        var c = settlement_cost.cost_file;
        if (!_isNullOrEmpty(c)) {
            var files = c.split("|");
            var files_list = common.arrayList();
            for (var j = 0; j < files.length; j++) {
                var file = files[j].split("=");
                files_list.add(file[file.length-1])
            }

            for (var j = 0; j < files_list.length; j++) {
                if (cost_file_list == '') {
                    cost_file_list = files_list[j];
                } else {
                    cost_file_list +=  ","+files_list[j];
                }
            }
        }
    })
    var coverFiles = $.queryService.select("docQuery").in("code",cost_file_list).findAll();
    print('得到的数据'+ coverFiles);
    if (coverFiles.length < 1) {
        httpResponse.setStatus(Java.type("javax.servlet.http.HttpServletResponse").SC_NOT_FOUND);
    } else {
        httpResponse.setContentType("application/x-msdownload" );
        // 下载的压缩文件名称 demo.zip 可修改
        httpResponse.setHeader("content-disposition", "attachment;filename=cost.zip");
        var ByteArrayInputStream = Java.type("java.io.ByteArrayInputStream");
        var ZipOutputStream = Java.type("org.apache.tools.zip.ZipOutputStream");
        var ZipEntry = Java.type("org.apache.tools.zip.ZipEntry");
        var zos = new ZipOutputStream(httpResponse.getOutputStream());
        for (var i=0;i<coverFiles.length;i++) {
            var shipment_gid=""
            settlement_cost_list.forEach(function (sp){
                if (sp.cost_file && sp.cost_file.indexOf(coverFiles[i].code)>=0){
                    if (common.isNullOrEmpty(shipment_gid)){
                        shipment_gid=sp.shipment_gid+"_"
                    }else if(shipment_gid.indexOf(sp.shipment_gid)>=0){
                        shipment_gid=shipment_gid
                    }else{
                        shipment_gid+=sp.shipment_gid+"_"
                    }
                }
            })
            var bytes = coverFiles[i].storage__data;
            if (_isNullOrEmpty(bytes)) {
                continue;
            }
            var zet = new ZipEntry(shipment_gid+coverFiles[i].filename);
            zos.putNextEntry(zet);
            Java.type("logwire.core.support.StreamUtil").copyStream(new ByteArrayInputStream(bytes),zos);
            zos.setEncoding("gbk");
        }
        zos.close();
    }
}
httpHandlers.tmsCostDownload.auth=true
httpHandlers.tmsCostDownload.path='/tms_cost_download'
