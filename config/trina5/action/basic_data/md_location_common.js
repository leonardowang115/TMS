function logmsg(msg){
    common.getLogger("md_location_common").info("========" + msg + "========");
}
var tokenUtil = Java.type("logwire.web.util.TokenUtil");
var StringBuffer = Java.type("java.lang.StringBuffer");
var Collections = Java.type("java.util.Collections");
var Hashing = Java.type("com.google.common.hash.Hashing");
var Charsets = Java.type("com.google.common.base.Charsets");

/*运输地点-同步运输地点到亿海蓝*/
actions.mdUpdateLocationToElane = function($, namespace, request, response){
    var datas = request.body.selectedRows;
    var fenceType = '12';// 默认为其他
    var message=""
    var messageType=""
    datas.forEach(function (data) {
        //调用location更新到亿海蓝的方法
        var result=common.mdLocationSyncToElane($,data,fenceType)
        result = JSON.parse(result);
        logmsg("运输地点同步返回结果"+common.toJson(result))
        if(result.status == "0"){
            if (common.isNullOrEmpty(data.attribute14)){
                data.put("elane_code", result.data.fenceNo)
            }
            data.put("fence_status", result.data.fenceStatus);
            data.put("radius", result.data.radius);
            data.put("shape", result.data.shape);
            data.put("path", result.data.path);
            if (!common.isNullOrEmpty(result.data.lat)){
                data.put("elane_lat",result.data.lat)
            }
            if (!common.isNullOrEmpty(result.data.lng)){
                data.put("elane_lng",result.data.lng)
            }
            $.queryService.update("md_location", data);
            message+=data.name+"同步成功;"
        }else{
            message+=data.name+"同步失败;"
            if(result.msg){
                message+="亿海蓝系统："+result.msg+';'
            }
            messageType="error"
        }
    })
    response.message=message
    response.messageType=messageType


}


/*地点更新到亿海蓝的公共方法
* data:单条地址信息
* fenceType：默认的类型*/
common.mdLocationSyncToElane=function($,data,fenceType){
    var appId =  common.get_preference($,'elane.fence.app-id', '');
    var appSecret =  common.get_preference($,'elane.fence.app-secret', '');
    var fenceMap = common.hashMap();
    if(common.isNullOrEmpty(data.type)){
        throw data.name+"的地点类型不能为空！"
    }
    if(common.isNullOrEmpty(data.name)){
        throw  data.name+"的地点名称不能为空！"
    }
    if(common.isNullOrEmpty(data.description)){
        throw  data.name+"的地点详细地址不能为空！"
    }

    if(data.type == "warehouse"){
        fenceType = "4";// 对应亿海蓝仓库
    }else if(data.type == "location"){
        fenceType = "12";// 对应亿海蓝其他
    }else if(data.type == "port"){
        fenceType = "1";// 对应亿海蓝港口
    }
    fenceMap.put("fenceType", fenceType);// 地点类型
    fenceMap.put("name", data.name);// 地点名称
    fenceMap.put("pointPlaceDetail", data.description);// 地点详细地址
    fenceMap.put("appId", appId);// 亿海蓝应用id
    if (!common.isNullOrEmpty(data.elane_code)){
        fenceMap.put("fenceNo", data.elane_code)
    }
    if (!common.isNullOrEmpty(data.path)){
        fenceMap.put("path", data.path)
    }
    if (!common.isNullOrEmpty(data.radius)){
        fenceMap.put("radius", data.radius)
    }
    if (!common.isNullOrEmpty(data.shape)){
        fenceMap.put("shape", data.shape)
    }
    if (!common.isNullOrEmpty(data.longitude)){
        fenceMap.put("lng", data.longitude)
    }
    if (!common.isNullOrEmpty(data.latitude)){
        fenceMap.put("lat", data.latitude)
    }
    var sign = common.tmCreateFenceSign(fenceMap, appSecret)// 生成电子围栏签名
    fenceMap.put("sign", sign);
    logmsg("===运输地点同步请求参数为"+common.toJson(fenceMap))
    var result = $.getSpringBean("AdapterProtocolService").output(null, "update_location_to_elane", fenceMap);
    return result
}

/**
 * 生成电子围栏签名
 * 对传入参数中的内容进行排序后以key=value&的形式拼接并加上盐
 * 例子：key1=value1&key2=value2&salt
 * 使用md5对拼接结果进行加密
 * @param {*} param 参数对象
 * @param {*} salt 盐
 * @author joey.shen 20230302
 */
common.tmCreateFenceSign = function(param, salt){
    var paramStr = "";
    var paramStrBuffer = new StringBuffer();
    var paramList = common.arrayList();

    // 通过数组实现参数的排序和拼接
    param.forEach(function(key){
        paramList.add(key);
    })
    Collections.sort(paramList);
    paramList.forEach(function(p){
        paramStrBuffer.append(p + "=" + param.get(p) + "&" );
    })

    paramStrBuffer.append(salt);
    paramStr = paramStrBuffer.toString();
    return Hashing.md5().hashString(paramStr, Charsets.UTF_8).toString();
}

/**
 * 亿海蓝电子围栏界面
 * 1.更新围栏状态为地点待同步
 * 2.跳转地图页面
 * @author joey.shen 20230221
 */
actions.tmSetElaneFence = function($, namespace, request, response){
    var data = request.body.selectedRows[0];
    var fenceNo = data.elane_code;
    url = "/l/tmElaneLocationPage/edit" + "?id=" + data.id + "&doorNo=" + fenceNo;
    data.put("fence_status", "3");
    $.queryService.update("md_location", data, "fence_status");
    response.code = "redirect";
    response.data = url;
}

/**
 * 定时更新运输地点围栏信息
 * 执行频率：0 10 0/6 * * ?
 * @author joey.shen 20230303
 */
tasks.tmDailyUpdateFenceInfo = function($, taskContext, args){
    var locations = $.queryService.select("md_transportation_query").eq("fence_status", "3").findAll();// 需要更新的地点
    logmsg("======需要更新的地点为"+common.toJson(locations))
    locations.forEach(function(location){
        common.tmGetElaneLocationInfo($, location);
    })
}
/**
 * 获取亿海蓝门店详情
 * @author joey.shen 20230303
 */
common.tmGetElaneLocationInfo = function($, data){
    var fenceMap = common.hashMap();

    var appId =  common.get_preference($,'elane.fence.app-id', '');
    var appSecret =  common.get_preference($,'elane.fence.app-secret', '');

    fenceMap.put("appId", appId)
    fenceMap.put("fenceNo", data.elane_code);
    var sign = common.tmCreateFenceSign(fenceMap, appSecret)// 生成电子围栏签名

    fenceMap.put("sign", sign);
    var result = $.getSpringBean("AdapterProtocolService").output(null, "elane_location_info", fenceMap);
    result = JSON.parse(result);
    if(result.status == "0" ){
        data.put("fence_status", "2");
        data.put("radius", result.data.radius);
        data.put("shape", result.data.shape);
        data.put("path", result.data.path);
        data.put("elane_lat", result.data.lat);
        data.put("elane_lng", result.data.lng);
        data.put("description", result.data.pointPlaceDetail);
        $.queryService.update("md_location", data);
    }
}


/*
*运输地点复制新增
*/
actions.transporTationLayoutCopyNew = function($, namespace, request, response) {
    var aux = request.body.aux
    if (aux && aux.refId && aux.datasetName) {//复制新增
        response.code = 'dataset_set'
        response.data = []
        var queryData = $.queryService.get(namespace, aux.refId)
        var query = $.query(namespace)
        common.prepareQueryDataForInsert($, query, queryData)
        response.data = common.queryDataToActionDatasetSet(aux.datasetName, queryData)
        return
    }
  }
  actions.transporTationLayoutCopyNew.namespace = 'md_transportation_query'
  actions.transporTationLayoutCopyNew.action = 'transporTationLayoutCopyNew'

  