function logmsg(msg) {
    common.getLogger("**********file_url_http.js**********").info(msg);
}
var OffsetDateTime = Java.type("java.time.OffsetDateTime");
var ApplicationException = Java.type("logwire.core.exceptions.ApplicationException");
var Document = Java.type("logwire.web.service.document.Document");
var HttpURLConnection = Java.type("java.net.HttpURLConnection");
var ByteArrayOutputStream = Java.type("java.io.ByteArrayOutputStream");

var InputStream = Java.type("java.io.InputStream");
var Url = Java.type("java.net.URL");
//承运商文件url保存到回单上
common.save_file_to_pod=function ($,shipment_gid,file_url,sign_number,event_date,parcel_zone) {
    // 1、接收到图片url
    var UUID = Java.type("java.util.UUID");
    //图片流数组
    var bytes = common.arrayList();
    var names = common.arrayList();
    var file_url_list = file_url.toString().split("|");
    logmsg("=========file_url_list=========" + file_url_list)
    var imgs ="";
    for (var i = 0; i < file_url_list.length; i++) {
        var urlpath = file_url_list[i];
        var fileid = UUID.randomUUID().toString().trim().replaceAll("-", "");
        var filenamelist = common.arrayList();
        filenamelist = urlpath.split("/");
        logmsg("=========filenamelist=========" + filenamelist)
        //var filename = filenamelist[filenamelist.length - 1];
        var filename = "提单文件_00"+(i+1)+".jpg"
        logmsg("=========filename=========" + filename)
        var ft = filename.split(".")[1];
        //var code = fileid+"."+(common.isNullOrEmpty(ft)?"jpg":ft);
        var code = fileid+"提单文件_00"+(i+1)+".jpg"
        //var external_code = fileid+"."+(common.isNullOrEmpty(ft)?"jpg":ft);
        var external_code = fileid+"提单文件_00"+(i+1)+".jpg"

        var url = new Url(urlpath);
        //打开url链接
        var conn = url.openConnection();
        conn.setDoOutput(true);
        conn.setDoInput(true);
        conn.setConnectTimeout(80000);
        conn.setReadTimeout(80000);
        conn.setUseCaches(false);
        conn.connect();
        //s输入流
        var inStream = conn.getInputStream();
        var count = conn.getContentLength();
        var contentType = conn.getContentType();
        var ByteArrayType = Java.type("byte[]");
        var byte = new ByteArrayType(1024);
        var out = new ByteArrayOutputStream(1024);
        var size = 0;
        // var titles = pics[i].split(".");
        //读文本到最后一行为-1时，退出
        while ((size = inStream.read(byte)) != -1) {
            out.write(byte, 0, size);
        }
        //批量下载存入document表，调文件服务
        // var document = new Document(
        //   null,
        //   null,
        //   pics[i],
        //   out.toByteArray().length,
        //   contentType
        // );
        // document.setBytes(out.toByteArray());
        // var code = $.documentService.save(document, "", "ssssss.png");

        var map =common.hashMap();
        map.put("code",code);
        map.put("data",out.toByteArray());
        $.queryService.insert("document_storage",map);
        logmsg("=========map========" + map)
        var document1 =common.hashMap();
        document1.put("code",code);
        document1.put("external_code",external_code);
        document1.put("filename",filename);
        document1.put("mime",contentType);
        document1.put("size",out.toByteArray().length);
        $.queryService.insert("document",document1);
        logmsg("=========document1========" + document1);
        imgs = common.isNullOrEmpty(imgs)?code:(imgs+ '|' + code)
    }
    var pod_no_list = $.queryService.select("lw_pod").eq("shipment_gid",shipment_gid).findAll();
    if (parcel_zone=="海外组件" || parcel_zone=="海外料件"){
        //国际更新提单文件（基础订单）
        var ob_gids=$.queryService.select("shipment_query").eq("shipment_gid",shipment_gid).findAll("order_base_gid")
        if (ob_gids.length){
            logmsg("=======更新提单文件的运单号为"+ob_gids[0].order_base_gid)
            $.queryService.createUpdate("order_base").eq("order_base_gid", ob_gids[0].order_base_gid)
                .set("image_group", imgs).update()
        }
    }else{
        //国内的更新回单文件
        if (pod_no_list.length){
            pod_no_list.forEach(function (pod_no) {
                //插入运输事件
                var nextvalSql = "select I_TRANSACTION_SEQUENCE.nextval nextval from dual"
                var nextvalList = $.getQueryService().getJdbcTemplate().queryForList(nextvalSql)
                var transaction_no = nextvalList.get(0).get("nextval")
                var ie_data = common.hashMap()
                ie_data.put("i_transaction_no", transaction_no) //事件号
                ie_data.put("domain_name", 'TRINA')
                ie_data.put("shipment_gid",shipment_gid)  //运单号
                ie_data.put("attribute13",pod_no.pod_no) //货单编号
                ie_data.put("attribute12",imgs) //图片
                ie_data.put("status_code_gid", "TRINA.POD_APP") //派车事件(接口)
                ie_data.put("eventdate", $.now()) //事件时间
                ie_data.put("insert_user", "TRINA.EDI")
                ie_data.put("insert_date", $.now())
                ie_data.put("event_received_date", $.now()) //事件上传时间
                logmsg("=========派车=========" + ie_data)
                $.queryService.insert("ie_shipmentstatus",ie_data)
                var existingIeRows = $.queryService.select("ie_shipmentstatus")
                    .eq('attribute13',pod_no.pod_no)
                    .and('ie_shipmentstatus.status_code_gid=? OR ie_shipmentstatus.status_code_gid=?', ['status_code_gid','status_code_gid'],['TRINA.POD_APP','TRINA.POD_MANUAL'])
                    .findAll()
                logger.debug("*************** existingIeRows *******************"+existingIeRows)
                var image_group = ""
                var pod_count = 0
                var pod_status= "false"


                existingIeRows.forEach(function(existingIeRow){
                    //图片链接合并，POD数量合计，状态更新
                    if (!_isNullOrEmpty(existingIeRow.get("attribute12"))) {
                        image_group += existingIeRow.get("attribute12") + "|"
                        pod_count ++
                        pod_status = "1"
                        logger.debug("*************** existingIeRows plus one *******************")

                    }
                })
                if(image_group) image_group = image_group.substring(0,image_group.length-1)

                //更新到 lw_pod  图片 、POD数量合计、状态

                var lw_pod= $.queryService.select("lw_pod")
                    .eq("pod_no",pod_no.pod_no)
                    .find()

                lw_pod.put("pod_count",pod_count)
                lw_pod.put("pod_status",pod_status)
                lw_pod.put("image_group",image_group)
                if (!$.queryService.update("lw_pod",lw_pod,"pod_count","pod_status","image_group")) {
                    throw ($.getProject().getMessageSourceAccessor().getMessage("response.data_modified_error"));
                }
                // 2021-05-14 gaoyang POD上传校验运单实际到达时间attribute_date5
                var shipments = $.queryService.select("shipment").eq("shipment_gid",shipment_gid).findAll();
                if (shipments.size() > 0) {
                    if (shipments[0].attribute_date5) {
                        var attribute_date5_time = new Date(shipments[0].attribute_date5).getTime();
                        var eventtime = new Date(event_date).getTime();
                        if (eventtime > attribute_date5_time) {
                            shipments[0].attribute_date5 = common.parseDateTime(event_date, 'yyyy-MM-dd HH:mm:ss');
                            $.queryService.update("shipment",shipments[0]);
                        }
                    }else {
                        shipments[0].attribute_date5 = common.parseDateTime(event_date, 'yyyy-MM-dd HH:mm:ss');
                        $.queryService.update("shipment",shipments[0]);
                    }
                }

            })

        }
    }
}

//根据url获取code
common.get_code_by_url=function ($,file_url) {
    var file_url_list = file_url.toString().split("|");
    var imgs ="";
    // 1、接收到图片url
    var UUID = Java.type("java.util.UUID");
    //图片流数组
    var bytes = common.arrayList();
    var names = common.arrayList();
    for (var i = 0; i < file_url_list.length; i++) {
        var urlpath = file_url_list[i];
        var fileid = UUID.randomUUID().toString().trim().replaceAll("-", "");
        var filenamelist = common.arrayList();
        filenamelist = urlpath.split("/");
        var filename = filenamelist[filenamelist.length - 1];
        var ft = filename.split(".")[1];
        var code = fileid+"."+ft;
        var external_code = fileid+"."+ft;

        var url = new Url(urlpath);
        //打开url链接
        var conn = url.openConnection();
        conn.setDoOutput(true);
        conn.setDoInput(true);
        conn.setConnectTimeout(80000);
        conn.setReadTimeout(80000);
        conn.setUseCaches(false);
        conn.connect();
        //s输入流
        var inStream = conn.getInputStream();
        var count = conn.getContentLength();
        var contentType = conn.getContentType();
        var ByteArrayType = Java.type("byte[]");
        var byte = new ByteArrayType(1024);
        var out = new ByteArrayOutputStream(1024);
        var size = 0;
        while ((size = inStream.read(byte)) != -1) {
            out.write(byte, 0, size);
        }
        var map =common.hashMap();
        map.put("code",code);
        map.put("data",out.toByteArray());
        $.queryService.insert("document_storage",map);
        logmsg("=========map========" + map)
        var document1 =common.hashMap();
        document1.put("code",code);
        document1.put("external_code",external_code);
        document1.put("filename",filename);
        document1.put("mime",contentType);
        document1.put("size",out.toByteArray().length);
        $.queryService.insert("document",document1);
        logmsg("=========document1========" + document1);
        imgs = common.isNullOrEmpty(imgs)?code:(imgs+ '|' + code)
    }
    return imgs
}