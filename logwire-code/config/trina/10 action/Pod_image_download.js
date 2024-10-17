httpHandlers.batchCoverDownload = function ($, httpRequest, httpResponse) {
	// querystring 目前格式：id=1,2,3
	var queryString = httpRequest.getQueryString();
	queryString = Java.type("java.net.URLDecoder").decode(queryString);
	print('请求参数'+queryString);
	var ids = queryString.split('=')[1];


	// 一个图片组件中 可能传了多张图片
	var rawCover = $.queryService.select("lw_pod").in("pod_no",ids).findAll();
	if (rawCover.length < 1) {
    	httpResponse.setStatus(Java.type("javax.servlet.http.HttpServletResponse").SC_NOT_FOUND);
    }
	var manuCocer = '';
	for (var i=0;i<rawCover.length;i++) {
		var c = rawCover[i].image_group;
	  logger.info("=========c=========" + c);
		if (!_isNullOrEmpty(c)) {
			var files = c.split("|");
			var files_list = common.arrayList();
			for (var j = 0; j < files.length; j++) {
				var file = files[j].split("=");
				files_list.add(file[file.length-1])
			}

			for (var j = 0; j < files_list.length; j++) {
				if (manuCocer == '') {
					manuCocer = files_list[j];
				} else {
					manuCocer +=  ","+files_list[j];
				}
			}
		}
	}
	logger.info("=========manuCocer=========" + manuCocer);
	// print('最后得到的封面code'+manuCocer);
    var coverFiles = $.queryService.select("docQuery").in("code",manuCocer).findAll();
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
        	var bytes = coverFiles[i].storage__data;
					if (_isNullOrEmpty(bytes)) {
						continue;
					}
        	var zet = new ZipEntry(coverFiles[i].filename);
            zos.putNextEntry(zet);
            Java.type("logwire.core.support.StreamUtil").copyStream(new ByteArrayInputStream(bytes),zos);
            zos.setEncoding("gbk");
    	}
        zos.close();
    }
}
httpHandlers.batchCoverDownload.auth=true
httpHandlers.batchCoverDownload.path='/Pod_image_download'
