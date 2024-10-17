function logmsg(msg) {
    common.getLogger("**********pod_signature_api.js**********").info(msg);
}
/**
 * pod签收情况接口
 *
 */
actions.pod_signature = function($, namespace, request, response){
    var jsonData = request.body.selectedRows[0].body;
    logmsg("-----------jsonData---------"+ common.toJson(jsonData))
    var rows = JSON.parse(jsonData);
    var pod_signature_api_list1=common.arrayList()
    logmsg("-----------rows---------"+ common.toJson(rows))
    logmsg(""+ common.toJson(rows.expectArrivalTimeBegin))
    var pod_signature_api_list=$.queryService.select("pod_signature_api").ge("insert_date", rows.TimeBegin).le("insert_date",rows.TimeEnd).like("parcel_zone",rows.parcelZone).findAll();

    logmsg("-----------pod_signature_api_list---------"+ common.toJson(pod_signature_api_list))
    pod_signature_api_list.forEach(function(psa){
        var map = common.hashMap();
        map.put("fPodNo",psa.pod_no);
        map.put("fShipmentGid",psa.shipment_gid );
        map.put("fPodType",psa.pod_type);
        map.put("fPodCount",psa.pod_count);
        map.put("fPodStatus",psa.pod_status);
        map.put("fImgGroup",psa.img_group);
        map.put("fDomainName",psa.domain_name);
        map.put("fVersion", psa.version);
        map.put("fDeleted",psa.deleted);
        map.put("fInsertUser",psa.insert_user);
        map.put("fInsertDate",psa.insert_date);
        map.put("fUpdateUser",psa.update_user);
        map.put("fUpdateDate",psa.update_date);
        map.put("fImageGroup",psa.image_group);
        map.put("fSourceLocationName",psa.source_location_name);
        map.put("fDestLocationName",psa.dest_location_name);
        map.put("fServprovName",psa.servprov_name);
        map.put("fReason",psa.reason);
        map.put("fPi",psa.pi);
        map.put("fErpStatus",psa.erp_status);
        map.put("fCreateUser",psa.create_user);
        map.put("fSo",psa.so);
        map.put("fReturnUser",psa.return_user);
        map.put("fSignQty",psa.sign_qty);
        map.put("fSfStatus",psa.sf_status);
        map.put("fSfStatus",psa.sf_return);
        map.put("sign_in_time",psa.sign_in_time);
        map.put("parcel_zone",psa.parcel_zone);
        pod_signature_api_list1.add(map)
    })
    var result_map=common.hashMap()
    result_map.put("code",200)
    result_map.put("message","success")
    result_map.put("data",pod_signature_api_list1)
    response.data=result_map;
    response.code = "200";
    response.message = "success";
    common.podSignatureLog($,jsonData,response,"pod_signature","POD签收","低代码平台")

}



/**
 *
 * 日志保存
 */
common.podSignatureLog = function($, jsonData,response, interfaceCode, interfaceName,external_system){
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
