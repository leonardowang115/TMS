function logmsg(msg) {
    common.getLogger("**********cms_interface.js**********").info(msg);
}

//提单信息回传接口-data转化jsonObject方法
common.tmbuildBlInformationReturnJsonObject = function($,datas){
    logmsg("=======提单信息回传接口入参为=======" + datas)
    var json_data = common.arrayList();
    var logwireHost = $.getUserPreferenceService().getString("LogwireHost");
    datas.forEach(function(data){
        var image_group = data.image_group;
        logmsg("=======image_group"+image_group)
        var url = '';
        var filename=''
        if (image_group != null && image_group != '' && image_group != undefined) {
            if (image_group.indexOf("|")>=0){
                var image_groups=image_group.split("|")
                for (var j = 0; j < image_groups.length; j++) {
                    var image=image_groups[j]
                    if (j!=image_groups.length-1){
                        url = url + logwireHost+'/handler/fileDownload?path=' + image.substring(image.indexOf("=")+1)+"|"
                        filename+=image.substring(0,image.indexOf("="))+"|"
                    }else{
                        url = url + logwireHost+'/handler/fileDownload?path=' + image.substring(image.indexOf("=")+1)
                        filename+=image.substring(0,image.indexOf("="))
                    }
                }

            }else{
                url = url + logwireHost+'/handler/fileDownload?path=' + image_group.substring(image_group.indexOf("=")+1)
                filename=image_group.substring(0,image_group.indexOf("="))
            }
        }
        logmsg("==========url路径为"+url)
        var c_map = common.hashMap(
            "sync_identifier","I",  //同步标识
            "bl_no",data.bl_no, //提单号
            "booking_no",data.booking_no, //订舱号
            "url",url, //文件下载地址
            "remark","", //备注
            "file_upload_time",data.file_upload_time==null?null:common.formatDateTime(data.file_upload_time, 'yyyy-MM-dd HH:mm:ss'), //代理反馈时间(文件上传时间)
            "on_board_time",data.on_board_time==null?null:common.formatDateTime(data.on_board_time, 'yyyy-MM-dd HH:mm:ss'),
            "clearing_company",data.clearing_company,
            "filename",filename
        )
        json_data.add(c_map)
    })
    var json = common.toJson(json_data)
    return json;
}

//提单信息回传接口-返回数据处理方法
common.tmblInformationReturnResult = function($,requestData,result){
    logmsg("=====提单信息回传接口请求参数==========" + requestData);
    logmsg("=====提单信息回传接口返回数据===============" + result);
    var interface_log_map = common.hashMap();
    var json_result=JSON.parse(result)
    if(json_result.Success){
        //调用成功
        interface_log_map.put("interface_status","10");	//接口状态-正常
    }else{
        //调用失败
        interface_log_map.put("error_message",json_result.ErrorMessage);	//异常信息
        interface_log_map.put("interface_status","20");	//接口状态-异常
    }
    //插入接口日志记录
    interface_log_map.put("interface_code","blInformationReturn");	//接口代码
    interface_log_map.put("interface_name","提单信息回传接口");	//接口描述
    interface_log_map.put("interface_type","HTTP");	//接口类型
    interface_log_map.put("external_system","CMS");	//外部系统
    interface_log_map.put("interface_way","发起");	//接口方式
    interface_log_map.put("request_data",requestData);	//请求报文
    interface_log_map.put("response_data",result);	//响应报文
    $.queryService.insert("tm_cms_interface_log",interface_log_map);
}