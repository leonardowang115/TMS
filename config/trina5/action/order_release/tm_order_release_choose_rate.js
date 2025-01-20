function logmsg(msg) {
    common.getLogger("**********tm_order_release_choose_rate.js**********").info(msg);
}
//运输订单筛选费率
actions.tm_order_release_filter_rate = function($,namespace, request, response) {
    var rows=request.body.selectedRows;
    var row = request.body.selectedRows[0];
    var aux=request.body.aux
    if (aux.selectAll){
        throw '该功能不支持全选操作'
    }
    logmsg("=====勾选订单bu为"+row.execute_bu)
    if (row.order_type.indexOf("国内")>=0){
        //构造数据
        var list=common.tm_inland_rate_mate($,row,common.hashMap(),true)
        logmsg("=====费率列表为"+common.toJson(list))
        var count=1;
        list.forEach(function (item) {
            item.put("_TX_CODE","I")
            item.put("seq_id",count)
            count++
        })
        response.setCode('dataset')
        response.appendCode('raw_event')
        response.appendData({
            'name': 'inland_rate_data',
            'value': {
                rows: list
            }
        })
        response.appendData(common.arrayList({
            'rawEventName': 'inland_rate_data.showDialog',
            'rawEventData': 'data'
        }))
    }else if(row.order_type.indexOf("国际")>=0){
        var order_release_gid_str=''
        rows.forEach(function (row){
            //判断是否已调度生成运单
            /*var shipment_list=$.queryService.select("tms_shipment").eq("order_release_gid",row.order_release_gid).findAll("shipment_gid");
            if (shipment_list.length){
                throw '订单号:'+row.order_release_gid.replace("TRINA.","")+"已调度完成,请刷新重试"
            }*/
            order_release_gid_str+=row.order_release_gid+"&"
        })
        order_release_gid_str=order_release_gid_str.substring(0,order_release_gid_str.length-1)
        var url = "/#/l/order_release_rate_match_page/edit?id="+order_release_gid_str;
        response.code = "open";
        response.data = {
            url: url
        }
    }else{
        throw '不合理的订单类型,请联系管理员'
    }

}


//国内费率匹配
common.tm_inland_rate_mate=function ($,order_release,check_map,ignore_carrier) {
    logmsg("=====订单信息为"+common.toJson(order_release))
    if (common.isNullOrEmpty(order_release.early_pickup_date)){
        throw '预计提货时间不能为空'
    }
    if (!common.isNullOrEmpty(order_release.source_location_id)){
        var check_list = common.arrayList();
        if (!check_map[order_release.source_location_id]) {
            //没有此类数据
            check_map[order_release.source_location_id] = $.queryService.select("md_location_with_contact_query").eq("id",order_release.source_location_id).findAll();
        }
        check_list = check_map[order_release.source_location_id];
        var check_flag = true;
        for (var n = 0; n < check_list.length; n++) {
            if (check_list[n].id == order_release.source_location_id) {
                order_release.source_location_name=check_list[n].name
                order_release.source_location_country=check_list[n].country
                order_release.source_location_province=check_list[n].province
                order_release.source_location_city=check_list[n].city
                order_release.source_location_district=check_list[n].district
                order_release.source_location_description=check_list[n].description
                order_release.source_location_contact_id=check_list[n].contact__id
                order_release.source_location_contact=check_list[n].contact__name
                order_release.source_location_contact_phone=check_list[n].contact__phone
                check_flag = false;
                break;
            }
        }
        if (check_flag) {
            throw '系统中不存在的提货地点:'+order_release.source_location_name
        }
    }else{
        throw '提货地点为空'
    }
    if (!common.isNullOrEmpty(order_release.dest_location_id)){
        var check_list = common.arrayList();
        if (!check_map[order_release.dest_location_id]) {
            //没有此类数据
            check_map[order_release.dest_location_id] = $.queryService.select("md_location_with_contact_query").eq("id",order_release.dest_location_id).findAll();
        }
        check_list = check_map[order_release.dest_location_id];
        var check_flag = true;
        for (var n = 0; n < check_list.length; n++) {
            if (check_list[n].id == order_release.dest_location_id) {
                order_release.dest_location_name=check_list[n].name
                order_release.dest_location_country=check_list[n].country
                order_release.dest_location_province=check_list[n].province
                order_release.dest_location_city=check_list[n].city
                order_release.dest_location_district=check_list[n].district
                order_release.dest_location_description=check_list[n].description
                order_release.dest_location_contact_id=check_list[n].contact__id
                order_release.dest_location_contact=check_list[n].contact__name
                order_release.dest_location_contact_phone=check_list[n].contact__phone
                check_flag = false;
                break;
            }
        }
        if (check_flag) {
            throw '系统中不存在的收货地点:'+order_release.dest_location_name
        }
    }else{
        throw '收货地点为空'
    }
    if (!common.isNullOrEmpty(order_release.equipment)){
        //基础数据校验
        var check_list = common.arrayList();
        if (!check_map[order_release.equipment]) {
            //没有此类数据
            check_map[order_release.equipment]= $.queryService.select("md_equipment").eq("name",order_release.equipment).findAll();
        }
        check_list = check_map[order_release.equipment];
        var check_flag = true;
        for (var n = 0; n < check_list.length; n++) {
            if (check_list[n].name == order_release.equipment) {
                order_release.equipment_id=check_list[n].id
                check_flag = false;
                break;
            }
        }
        if (check_flag) {
            throw '系统中不存在的车型:'+order_release.equipment
        }
    }else{
        throw '车型为空'
    }
    //组件销售类型必填
    if (common.isNullOrEmpty(order_release.channel) && order_release.execute_bu=='CMBU'){
        throw '销售类型为空'
    }
    if (ignore_carrier){
        var attribute=common.tm_get_equipment_para_name($,order_release.equipment)
        //忽略承运商条件
        var rate_list=$.queryService.select("tm_basic_rate_query")
            .gt(attribute,0)
            .eq("source_location_id",order_release.source_location_id)
            .eq("dest_location_id",order_release.dest_location_id)
            .le("effective_date",order_release.early_pickup_date)
            .ge("expiration_date",order_release.early_pickup_date)
            .orderBy(attribute, "ASC")
        if(order_release.execute_bu=='CMBU'){
            rate_list=rate_list.eq("channel",order_release.channel).findAll()
        }else if(order_release.execute_bu=='TBU'){
            if(!common.isNullOrEmpty(order_release.land_rate_label)){
                rate_list=rate_list.eq("rate_geo_desc",order_release.land_rate_label).findAll()
            }else{
                rate_list=rate_list.findAll()
            }
        }else{
            //其他bu暂无其他条件
            rate_list=rate_list.findAll()
        }
        var rate_id_list=common.arrayList()
        rate_list.forEach(function (rate){
            rate_id_list.add(rate.id)
        })
        var rate_list2=$.queryService.select("tm_basic_rate_query")
            .gt(attribute,0)
            .eq("source_location_city",order_release.source_location_city)
            .eq("dest_location_city",order_release.dest_location_city)
            .le("effective_date",order_release.early_pickup_date)
            .ge("expiration_date",order_release.early_pickup_date)
        if(order_release.execute_bu=='CMBU'){
            rate_list2=rate_list2.eq("channel",order_release.channel)
        }else if(order_release.execute_bu=='TBU'){
            if(!common.isNullOrEmpty(order_release.land_rate_label)){
                rate_list2=rate_list2.eq("rate_geo_desc",order_release.land_rate_label)
            }
        }else{
            //其他bu暂无其他条件
        }
        if(rate_id_list.length){
            rate_list2=rate_list2.notIn("id",rate_id_list).orderBy(attribute, "ASC").findAll()
        }else {
            rate_list2=rate_list2.orderBy(attribute, "ASC").findAll()
        }
        rate_list.addAll(rate_list2)
        common.tm_sort_by_attribute($,rate_list,attribute,"ASC")
        logmsg("=====费率筛选出的list为"+common.toJson(rate_list))
        return rate_list
    }else{
        //导入匹配新增条件land_rate_label标号
        //先使用点到点匹配
        var rate_list=$.queryService.select("tm_basic_rate_line_with_head")
            .eq("equipment",order_release.equipment)
            .eq("head__source_location_id",order_release.source_location_id)
            .eq("head__dest_location_id",order_release.dest_location_id)
            .le("head__effective_date",order_release.early_pickup_date)
            .ge("head__expiration_date",order_release.early_pickup_date)
        if(order_release.execute_bu=='CMBU'){
            rate_list=rate_list.eq("head__channel",order_release.channel)
        }else if(order_release.execute_bu=='TBU'){
            if(!common.isNullOrEmpty(order_release.land_rate_label)){
                rate_list=rate_list.eq("head__rate_geo_desc",order_release.land_rate_label)
            }
        }else{
            //其他bu暂无其他条件
        }
        if (!common.isNullOrEmpty(order_release.carrier)){
            rate_list=rate_list.eq("head__carrier",order_release.carrier).findAll()
        }else{
            rate_list=rate_list.findAll()
        }
        if (rate_list.size()==1){
            logmsg("====点到点匹配到费率,费率标识为"+rate_list[0].head__id)
            //匹配到费率
            order_release.land_rate_id=rate_list[0].head__id
            order_release.carrier=rate_list[0].head__carrier
            order_release.carrier_id=rate_list[0].head__carrier_id
            order_release.land_rate_label=rate_list[0].head__rate_geo_desc
            order_release.land_rate_name=rate_list[0].head__rate_mark
        }else{
            //再使用城市进行匹配
            rate_list=$.queryService.select("tm_basic_rate_line_with_head")
                .eq("equipment",order_release.equipment)
                .eq("head__source_location_city",order_release.source_location_city)
                .eq("head__dest_location_city",order_release.dest_location_city)
                .le("head__effective_date",order_release.early_pickup_date)
                .ge("head__expiration_date",order_release.early_pickup_date)
            if(order_release.execute_bu=='CMBU'){
                rate_list=rate_list.eq("head__channel",order_release.channel)
            }else if(order_release.execute_bu=='TBU'){
                if(!common.isNullOrEmpty(order_release.land_rate_label)){
                    rate_list=rate_list.eq("head__rate_geo_desc",order_release.land_rate_label)
                }
            }else{
                //其他bu暂无其他条件
            }
            if (!common.isNullOrEmpty(order_release.carrier)){
                rate_list=rate_list.eq("head__carrier",order_release.carrier).findAll()
            }else{
                rate_list=rate_list.findAll()
            }
            if (rate_list.size()==1){
                logmsg("====城市到匹配到费率,费率标识为"+rate_list[0].head__id)
                //匹配到费率
                order_release.land_rate_id=rate_list[0].head__id
                order_release.carrier=rate_list[0].head__carrier
                order_release.carrier_id=rate_list[0].head__carrier_id
                order_release.land_rate_label=rate_list[0].head__rate_geo_desc
                order_release.land_rate_name=rate_list[0].head__rate_mark
            }
        }
        logmsg("=====查到的费率列表为"+common.toJson(rate_list))
        return rate_list
    }

}
//根据车型返回字段名
common.tm_get_equipment_para_name=function ($,equipment) {
    var order_by=""
    if (equipment=='4M2平板'){
        order_by = '4m2_flat'
    }else if(equipment=='6M8平板'){
        order_by = '6m8_flat'
    }else if(equipment=='9M6平板'){
        order_by = '9m6_flat'
    }else if(equipment=='13M平板'){
        order_by = '13m_flat'
    }else if(equipment=='13M75平板'){
        order_by = '13m75_flat'
    }else if(equipment=='17M5平板'){
        order_by = '17m5_flat'
    }else if(equipment=='4M2厢车'){
        order_by = '4m2_box'
    }else if(equipment=='6M8厢车'){
        order_by = '6m8_box'
    }else if(equipment=='9M6厢车'){
        order_by = '9m6_box'
    }else if(equipment=='13M厢车'){
        order_by = '13m_box'
    }else if(equipment=='16M5厢车'){
        order_by = '16m5_box'
    }else if(equipment=='17M5厢车'){
        order_by = '17m5_box'
    }else if(equipment=='13M飞翼'){
        order_by = '13m_box'
    }else if(equipment=='16M5厢车'){
        order_by = '16m5_box'
    }else if(equipment=='17M5厢车'){
        order_by = '17m5_box'
    }else if(equipment=='6M8飞翼'||equipment=='6M8飞翼车'){
        order_by = '6m8_wing'
    }else if(equipment=='9M6飞翼'||equipment=='9M6飞翼车'){
        order_by = '9m6_wing'
    }else if(equipment=='13M飞翼'||equipment=='13M飞翼车'){
        order_by = '13m_wing'
    }else if(equipment=='16M5飞翼'){
        order_by = '16m5_wing'
    }else if(equipment=='17M5飞翼'){
        order_by = '17m5_wing'
    }else if(equipment=='配载'){
        order_by = 'stowage'
    }else if(equipment=='4M2危化品车'){
        order_by = '4m2_danger'
    }else if(equipment=='6M8危化品车'){
        order_by = '6m8_danger'
    }else if(equipment=='6M8恒温车'){
        order_by = '6m8_ct'
    }else if(equipment=='9M6恒温车'){
        order_by = '9m6_ct'
    }else if(equipment=='公路按托'){
        order_by = 'gl_pallet'
    }else if(equipment=='公铁按托'){
        order_by = 'gt_pallet'
    }else if(equipment=='公水按托'){
        order_by = 'gs_pallet'
    }else{
        throw '未配置的车型'+equipment+",请联系管理员"
    }
    return order_by
}

//按照attribute排序
common.tm_sort_by_attribute=function ($,list,attribute,sort) {
    for (var i = 0; i < list.size() - 1; i++) {
        for (var j = 0; j < list.size() - i - 1; j++) {
            var obj1 = list[j];
            var obj2 = list[j + 1];
            logmsg("=====obj1"+obj1[attribute])
            logmsg("=====obj2"+obj2[attribute])
            if (sort=='ASC'){
                if (parseInt(obj1[attribute]) > parseInt(obj2[attribute])){
                    list[j]=obj2;
                    list[j+1]=obj1;
                }
            }else{
                if (parseInt(obj1[attribute]) < parseInt(obj2[attribute])){
                    list[j]=obj2;
                    list[j+1]=obj1;
                }
            }

        }
    }
}


//自动筛选费率按钮
actions.tm_inland_auto_select_contracts = function ($, namespace, request, response) {
    var rows = request.body.aux.rows
    logmsg("====rows[0]"+common.toJson(rows))
    var inland_rate_list=common.tm_inland_rate_mate($,rows[0],common.hashMap(),true)
    logmsg("=====inland_rate_list为"+common.toJson(inland_rate_list))
    response.code = 'dataset_set'
    response.data = common.createDataset(
        {
            name: 'inland_rate_data',
            value: {
                rows: inland_rate_list
            }
        }
    )


}


//国内勾选费率确认
actions.tm_inland_rate_dataSubmit=function ($,ns,request, response) {
    var aux = request.body.aux;
    var inland_rate_data= aux.inland_rate_data
    logmsg("=====inland_rate_data"+common.toJson(inland_rate_data))
    var rows=aux.rows
    var order_release_id_list=common.arrayList()
    rows.forEach(function (row){
        order_release_id_list.add(row.id)
    })
    var count=0
    var land_rate_id=null
    var land_rate_label=null
    var land_rate_name=null
    var carrier=null
    var carrier_id=null
    inland_rate_data.rows.forEach(function (data) {
        if (data.isSelected){
            count++
            land_rate_id=data.id
            land_rate_label=data.rate_geo_desc
            land_rate_name=data.rate_mark
            carrier=data.carrier
            carrier_id=data.carrier_id
        }
    })
    if (count!=1){
        throw '只能勾选一条费率数据'
    }
    $.queryService.createUpdate("tm_order_release").in("id", order_release_id_list)
        .set("land_rate_id",land_rate_id)
        .set("land_rate_label",land_rate_label)
        .set("land_rate_name",land_rate_name)
        .set("carrier",carrier)
        .set("carrier_id",carrier_id)
        .update()
    response.message='更新成功'
}
