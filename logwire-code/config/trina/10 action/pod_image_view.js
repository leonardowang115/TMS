function logmsg(msg) {
    common.getLogger("**********pod_image_view.js**********").info(msg);
}
/**
 * 国内otd达成率
 *
 */
actions.podImageView = function($, namespace, request, response){
    var jsonData = request.body.selectedRows[0].body;
    logmsg("-----------jsonData---------"+ common.toJson(jsonData))
    var logwireHost = $.getUserPreferenceService().getString("LogwireHost");
    var rows = JSON.parse(jsonData);
    var pod_image_view_list1=common.arrayList()
    logmsg("-----------rows---------"+ common.toJson(rows))
    logmsg(""+ common.toJson(rows.expectArrivalTimeBegin))
    var pod_image_view_list=$.queryService.select("oversea_pod_image_view").eq("pi", rows.contractNo).findAll();
    if(pod_image_view_list.length>0){
        logmsg("-----------pod_image_view_list---------"+ common.toJson(pod_image_view_list))
        pod_image_view_list.forEach(function(pod_image_view_list){
            var image_path = pod_image_view_list.image_path;
            logmsg("=======image_path"+image_path)
            var url = '';
            if (image_path != null && image_path != '' && image_path != undefined) {
                if (image_path.indexOf("|")>=0){
                    var image_paths=image_path.split("|")
                    for (var j = 0; j < image_paths.length; j++) {
                        var image=image_paths[j]
                        if (j!=image_paths.length-1){
                            url = url + logwireHost+'/handler/fileDownload?path=' + image.substring(image.indexOf("=")+1)+"|"
                        }else{
                            url = url + logwireHost+'/handler/fileDownload?path=' + image.substring(image.indexOf("=")+1)
                        }
                    }
                }else{
                    url = url + logwireHost+'/handler/fileDownload?path=' + image_path.substring(image_path.indexOf("=")+1)
                }
            }
            logmsg("==========url路径为"+url)
            var map = common.hashMap();
            map.put("url",url); //文件下载地址
            pod_image_view_list1.add(map)
        })
    }else {
        var inland_pod_image_view_list=$.queryService.select("inland_pod_image_view").eq("pi", rows.contractNo).findAll();
        logmsg("-----------inland_pod_image_view_list---------"+ common.toJson(inland_pod_image_view_list))
        inland_pod_image_view_list.forEach(function(inland_pod_image_view_list){
            var image_path = inland_pod_image_view_list.image_path;
            logmsg("=======image_path"+image_path)
            var url = '';
            if (image_path != null && image_path != '' && image_path != undefined) {
                if (image_path.indexOf("|")>=0){
                    var image_paths=image_path.split("|")
                    for (var j = 0; j < image_paths.length; j++) {
                        var image=image_paths[j]
                        if (j!=image_paths.length-1){
                            url = url + logwireHost+'/handler/fileDownload?path=' + image.substring(image.indexOf("=")+1)+"|"
                        }else{
                            url = url + logwireHost+'/handler/fileDownload?path=' + image.substring(image.indexOf("=")+1)
                        }
                    }
                }else{
                    url = url + logwireHost+'/handler/fileDownload?path=' + image_path.substring(image_path.indexOf("=")+1)
                }
            }
            logmsg("==========url路径为"+url)
            var map = common.hashMap();
            map.put("url",url); //文件下载地址
            pod_image_view_list1.add(map)
        })

    }

    var result_map=common.hashMap()
    result_map.put("code",200)
    result_map.put("message","success")
    result_map.put("data",pod_image_view_list1)
    response.data=result_map;
    response.code = "200";
    response.message = "success";
    common.OtdBsDataLog($,jsonData,response,"podImageView","获取pod图片","??")

}

/**
 * 日志保存
 */
common.OtdBsDataLog = function($, jsonData,response,  interfaceCode, interfaceName,external_system){
    var interfaceLogMap = common.hashMap();

    if(response.code == "200"){//调用成功
        interfaceLogMap.put("interface_status", "10");
    }else{
        //调用失败
        interfaceLogMap.put("error_message", response.message);
        interfaceLogMap.put("interface_status", "20");
    }
    interfaceLogMap.put("interface_code", interfaceCode);
    interfaceLogMap.put("interface_name", interfaceName);
    interfaceLogMap.put("request_data", jsonData);
    interfaceLogMap.put("response_data",common.toJson(response));
    interfaceLogMap.put("interface_type", "HTTP");  //接口类型
    interfaceLogMap.put("external_system", external_system);    //外部系统
    interfaceLogMap.put("interface_way", "接收"); //接口方式

    $.queryService.insert("interface_log", interfaceLogMap);
}
