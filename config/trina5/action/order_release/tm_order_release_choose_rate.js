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
    //如果等于一掉顿，先用订单号去效验结算单，如果有结算单,且结算单处理阶段不是承运商，则提示报错，不能修改费率。
    if(row.dispatch_status=="OR_PLANNED"){
        var spLists=$.queryService.select("tm_shipment").in("order_no",row.order_no).findAll("complete_status");
        if(row.execute_bu=='TBU' && row.order_type.indexOf("国际")>=0){
           //支架国际不判断确认情况到选中费率的时候校验
        }else{
            for (var i = 0; i < spLists.length; i++) {
                if (spLists[i].complete_status != 'NEW') {
                    throw '订单号['+row.order_no+']生成运单已确认,不能再同步费率'
                }
            }
        }

    }
    logmsg("=====勾选订单bu为"+row.execute_bu)
    if (row.order_type.indexOf("国内")>=0){
        if('CMBU'.equals(row.execute_bu) || 'MMBU'.equals(row.execute_bu)){
            //组件的使用单独的筛选费率页面
            var order_release_id_str=''
            rows.forEach(function (row){
                order_release_id_str+=row.id+"&"
            })
            order_release_id_str=order_release_id_str.substring(0,order_release_id_str.length-1)
            var url = "/#/l/tm_inland_or_rate_match_page/edit?id="+order_release_id_str;
            response.code = "open";
            response.data = {
                url: url
            }
        }else if('TBU'.equals(row.execute_bu)){
                //直接的使用单独的筛选费率页面
                var order_release_id_str=''
                rows.forEach(function (row){
                    order_release_id_str+=row.id+"&"
                })
                order_release_id_str=order_release_id_str.substring(0,order_release_id_str.length-1)
                var url = "/#/l/tm_zj_inland_or_rate_match_page/edit?id="+order_release_id_str;
                response.code = "open";
                response.data = {
                    url: url
                }
        }else if('ESBU'.equals(row.execute_bu)){
                //直接的使用单独的筛选费率页面
                var order_release_id_str=''
                rows.forEach(function (row){
                    order_release_id_str+=row.id+"&"
                })
                order_release_id_str=order_release_id_str.substring(0,order_release_id_str.length-1)
                var url = "/#/l/tm_esbu_inland_or_rate_match_page/edit?id="+order_release_id_str;
                response.code = "open";
                response.data = {
                    url: url
                }
        }else{
            throw '不支持的bu,请检查'
        }
    }else if(row.order_type.indexOf("国际")>=0){
        var truck_list=$.queryService.select("md_equipment_truck_query").eq("name",row.equipment).findAll("id")
        if(row.inco_term && row.inco_term.indexOf("F")==0 && truck_list.size()>0){
            //F条款的订单,车型
            if('CMBU'.equals(row.execute_bu) || 'MMBU'.equals(row.execute_bu)){
                //组件的使用单独的筛选费率页面
                var order_release_id_str=''
                rows.forEach(function (row){
                    order_release_id_str+=row.id+"&"
                })
                order_release_id_str=order_release_id_str.substring(0,order_release_id_str.length-1)
                var url = "/#/l/tm_inland_or_rate_match_page/edit?id="+order_release_id_str;
                response.code = "open";
                response.data = {
                    url: url
                }
            }else if('TBU'.equals(row.execute_bu) || 'ESBU'.equals(row.execute_bu)){
                //直接的使用单独的筛选费率页面
                var order_release_id_str=''
                rows.forEach(function (row){
                    order_release_id_str+=row.id+"&"
                })
                order_release_id_str=order_release_id_str.substring(0,order_release_id_str.length-1)
                var url = "/#/l/tm_zj_inland_or_rate_match_page/edit?id="+order_release_id_str;
                response.code = "open";
                response.data = {
                    url: url
                }
            }
        }else{
            var order_release_id_str=''
            rows.forEach(function (row){
                order_release_id_str+=row.id+"&"
            })
            order_release_id_str=order_release_id_str.substring(0,order_release_id_str.length-1)
            var url = "/#/l/tm_cmbu_order_release_rate_match_page/edit?id="+order_release_id_str;
            response.code = "open";
            response.data = {
                url: url
            }
        }


    }else{
        throw '不合理的订单类型,请联系管理员'
    }

}
//国际运输订单筛选费率
actions.tm_oversea_order_release_filter_rate = function($,namespace, request, response) {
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
        var order_release_id_str=''
        rows.forEach(function (row){
            order_release_id_str+=row.id+"&"
        })
        order_release_id_str=order_release_id_str.substring(0,order_release_id_str.length-1)
        var url = "/#/l/tm_cmbu_order_release_rate_match_page/edit?id="+order_release_id_str;
        response.code = "open";
        response.data = {
            url: url
        }
    }else{
        throw '不合理的订单类型,请联系管理员'
    }

}
//国内运输订单筛选费率
actions.tm_inland_order_release_filter_rate = function($,namespace, request, response) {
    var rows=request.body.selectedRows;
    var row = request.body.selectedRows[0];
    var aux=request.body.aux
    if (aux.selectAll){
        throw '该功能不支持全选操作'
    }
    logmsg("=====勾选订单bu为"+row.execute_bu)
    if('CMBU'.equals(row.execute_bu) || 'MMBU'.equals(row.execute_bu)){
        //组件和主材的使用单独的筛选费率页面
        var order_release_id_str=''
        rows.forEach(function (row){
            order_release_id_str+=row.id+"&"
        })
        order_release_id_str=order_release_id_str.substring(0,order_release_id_str.length-1)
        var url = "/#/l/tm_inland_or_rate_match_page/edit?id="+order_release_id_str;
        response.code = "open";
        response.data = {
            url: url
        }
    }else{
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
    }

}
//国内费率匹配
common.tm_inland_rate_mate=function ($,order_release,check_map,ignore_carrier) {
    logmsg("=====订单信息为"+common.toJson(order_release))
    if (common.isNullOrEmpty(order_release.early_pickup_date)){
        throw '要求提货时间不能为空'
    }
    if (!common.isNullOrEmpty(order_release.source_location_id)){
        var check_list = common.arrayList();
        if (!check_map[order_release.source_location_id]) {
            //没有此类数据
            check_map[order_release.source_location_id] = $.queryService.select("md_location_with_contact_query").eq("id",order_release.source_location_id).findAll();
        }
        check_list = check_map[order_release.source_location_id];
        logmsg("=====check_list的值为"+common.toJson(check_list))
        var check_flag = true;
        for (var n = 0; n < check_list.length; n++) {
            if (check_list[n].id.toString() == order_release.source_location_id.toString()) {
                order_release.source_location_id=check_list[n].id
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
            throw '系统中不存在的提货地点id:'+order_release.source_location_id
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
            if (check_list[n].id.toString() == order_release.dest_location_id.toString()) {
                order_release.dest_location_id=check_list[n].id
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
            throw '系统中不存在的收货地点id:'+order_release.dest_location_id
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
        //var attribute=common.tm_get_equipment_para_name($,order_release.equipment)
        //忽略承运商条件
        var rate_list=$.queryService.select("tm_basic_rate_line_with_head")
            .eq("equipment",order_release.equipment)
            .eq("head__rate_name","国内陆运费率")
            .ne("custom_arg1","按阶梯重量")
            .eq("head__rate_status","1")
            .ne("head__data_source","TMS4")
            .eq("head__source_location_id",order_release.source_location_id)
            .eq("head__dest_location_id",order_release.dest_location_id)
            .eq("head__execute_bu",order_release.execute_bu)
            .le("head__effective_date",order_release.early_pickup_date)
            .ge("head__expiration_date",order_release.early_pickup_date)
            .orderBy("price", "ASC")
        if(order_release.execute_bu=='CMBU'){
            rate_list=rate_list.eq("head__channel",order_release.channel).findAll()
        }else{
            //其他bu按照支架判断条件
            /*if(!common.isNullOrEmpty(order_release.land_rate_label)){
                rate_list=rate_list.eq("head__rate_geo_desc",order_release.land_rate_label).findAll()
            }else{
                rate_list=rate_list.findAll()
            }*/
            rate_list=rate_list.findAll()
        }
        var rate_id_list=common.arrayList()
        rate_list.forEach(function (rate){
            rate_id_list.add(rate.id)
        })
        //再用城市匹配
        if(!common.isNullOrEmpty(order_release.source_location_city) && !common.isNullOrEmpty(order_release.dest_location_city)){
            var rate_list2=$.queryService.select("tm_basic_rate_line_with_head")
                .eq("equipment",order_release.equipment)
                .eq("head__rate_name","国内陆运费率")
                .ne("custom_arg1","按阶梯重量")
                .ne("head__data_source","TMS4")
                .eq("head__rate_status","1")
                .eq("head__source_location_city",common.get_real_city($,order_release.source_location_city))
                .eq("head__dest_location_city",common.get_real_city($,order_release.dest_location_city))
                .eq("head__execute_bu",order_release.execute_bu)
                .le("head__effective_date",order_release.early_pickup_date)
                .ge("head__expiration_date",order_release.early_pickup_date)
            if(order_release.execute_bu=='CMBU'){
                rate_list2=rate_list2.eq("head__channel",order_release.channel)
            }else{
                //其他bu按照支架条件筛选
                /*if(!common.isNullOrEmpty(order_release.land_rate_label)){
                    rate_list2=rate_list2.eq("head__rate_geo_desc",order_release.land_rate_label)
                }*/
            }
            if(rate_id_list.length){
                rate_list2=rate_list2.notIn("id",rate_id_list).orderBy("price", "ASC").findAll()
            }else {
                rate_list2=rate_list2.orderBy("price", "ASC").findAll()
            }
            if(rate_list2.length>0){
                rate_list2.forEach(function (rate){
                    rate_id_list.add(rate.id)
                })
            }
            rate_list.addAll(rate_list2)
        }

        //使用区县匹配
        if(!common.isNullOrEmpty(order_release.source_location_district) && !common.isNullOrEmpty(order_release.dest_location_district)){
            var rate_list3=$.queryService.select("tm_basic_rate_line_with_head")
                .eq("equipment",order_release.equipment)
                .eq("head__rate_name","国内陆运费率")
                .ne("custom_arg1","按阶梯重量")
                .ne("head__data_source","TMS4")
                .eq("head__rate_status","1")
                .eq("head__source_location_district",order_release.source_location_district)
                .eq("head__dest_location_district",order_release.dest_location_district)
                .eq("head__execute_bu",order_release.execute_bu)
                .le("head__effective_date",order_release.early_pickup_date)
                .ge("head__expiration_date",order_release.early_pickup_date)
            if(order_release.execute_bu=='CMBU'){
                rate_list3=rate_list3.eq("head__channel",order_release.channel)
            }else{
                //其他bu按照支架条件筛选
                /*if(!common.isNullOrEmpty(order_release.land_rate_label)){
                    rate_list3=rate_list3.eq("head__rate_geo_desc",order_release.land_rate_label)
                }*/
            }
            if(rate_id_list.length){
                rate_list3=rate_list3.notIn("id",rate_id_list).orderBy("price", "ASC").findAll()
            }else {
                rate_list3=rate_list3.orderBy("price", "ASC").findAll()
            }
            rate_list.addAll(rate_list3)
        }
        common.tm_sort_by_attribute($,rate_list,"price")
        logmsg("=====费率筛选出的list为"+common.toJson(rate_list))
        return rate_list
    }else{
        //导入匹配新增条件land_rate_label标号
        //先使用点到点匹配
        var rate_list=$.queryService.select("tm_basic_rate_line_with_head")
            .eq("equipment",order_release.equipment)
            .eq("head__rate_name","国内陆运费率")
            .ne("head__data_source","TMS4")
            .eq("head__source_location_id",order_release.source_location_id)
            .eq("head__dest_location_id",order_release.dest_location_id)
            .eq("head__execute_bu",order_release.execute_bu)
            .le("head__effective_date",order_release.early_pickup_date)
            .ge("head__expiration_date",order_release.early_pickup_date)
        if(order_release.execute_bu=='CMBU'){
            rate_list=rate_list.eq("head__channel",order_release.channel)
        }else{
            //其他bu按照支架一样
            if(!common.isNullOrEmpty(order_release.land_rate_label)){
                rate_list=rate_list.eq("head__rate_geo_desc",order_release.land_rate_label)
            }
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
            if(!common.isNullOrEmpty(order_release.source_location_city) && !common.isNullOrEmpty(order_release.dest_location_city)){
                //再使用城市进行匹配
                rate_list=$.queryService.select("tm_basic_rate_line_with_head")
                    .eq("equipment",order_release.equipment)
                    .eq("head__rate_name","国内陆运费率")
                    .ne("head__data_source","TMS4")
                    .eq("head__source_location_city",common.get_real_city($,order_release.source_location_city))
                    .eq("head__dest_location_city",common.get_real_city($,order_release.dest_location_city))
                    .eq("head__execute_bu",order_release.execute_bu)
                    .le("head__effective_date",order_release.early_pickup_date)
                    .ge("head__expiration_date",order_release.early_pickup_date)
                if(order_release.execute_bu=='CMBU'){
                    rate_list=rate_list.eq("head__channel",order_release.channel)
                }else{
                    //其他bu按照支架条件过滤
                    if(!common.isNullOrEmpty(order_release.land_rate_label)){
                        rate_list=rate_list.eq("head__rate_geo_desc",order_release.land_rate_label)
                    }
                }
                if (!common.isNullOrEmpty(order_release.carrier)){
                    rate_list=rate_list.eq("head__carrier",order_release.carrier).findAll()
                }else{
                    rate_list=rate_list.findAll()
                }
            }
            if (rate_list.size()==1){
                logmsg("====城市到匹配到费率,费率标识为"+rate_list[0].head__id)
                //匹配到费率
                order_release.land_rate_id=rate_list[0].head__id
                order_release.carrier=rate_list[0].head__carrier
                order_release.carrier_id=rate_list[0].head__carrier_id
                order_release.land_rate_label=rate_list[0].head__rate_geo_desc
                order_release.land_rate_name=rate_list[0].head__rate_mark
            }else{
                //再使用区县匹配
                if(!common.isNullOrEmpty(order_release.source_location_city) && !common.isNullOrEmpty(order_release.dest_location_city)){
                    rate_list=$.queryService.select("tm_basic_rate_line_with_head")
                        .eq("equipment",order_release.equipment)
                        .eq("head__rate_name","国内陆运费率")
                        .ne("head__data_source","TMS4")
                        .eq("head__source_location_district",order_release.source_location_district)
                        .eq("head__dest_location_district",order_release.dest_location_district)
                        .eq("head__execute_bu",order_release.execute_bu)
                        .le("head__effective_date",order_release.early_pickup_date)
                        .ge("head__expiration_date",order_release.early_pickup_date)
                    if(order_release.execute_bu=='CMBU'){
                        rate_list=rate_list.eq("head__channel",order_release.channel)
                    }else{
                        //其他bu按照支架条件过滤
                        if(!common.isNullOrEmpty(order_release.land_rate_label)){
                            rate_list=rate_list.eq("head__rate_geo_desc",order_release.land_rate_label)
                        }
                    }
                    if (!common.isNullOrEmpty(order_release.carrier)){
                        rate_list=rate_list.eq("head__carrier",order_release.carrier).findAll()
                    }else{
                        rate_list=rate_list.findAll()
                    }
                }
                if (rate_list.size()==1){
                    logmsg("====区县到区县到费率,费率标识为"+rate_list[0].head__id)
                    //匹配到费率
                    order_release.land_rate_id=rate_list[0].head__id
                    order_release.carrier=rate_list[0].head__carrier
                    order_release.carrier_id=rate_list[0].head__carrier_id
                    order_release.land_rate_label=rate_list[0].head__rate_geo_desc
                    order_release.land_rate_name=rate_list[0].head__rate_mark
                }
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
    }else if(equipment=='大件车13M75(储能柜)'){
        order_by = '13m75_cn'
    }else if(equipment=='大件车13M75(吊具+储能柜)'){
        order_by = '13m75_cn_dj'
    }else if(equipment=='大件车17M5(储能柜)'){
        order_by = '17m5_cn'
    }else if(equipment=='大件车17M5(吊具+储能柜)'){
        order_by = '17m5_cn_dj'
    }else if(equipment=='＜4.2m(专车)'){
        order_by = '4m2_zc'
    }else{
        throw '未配置的车型'+equipment+",请联系管理员"
    }
    return order_by
}

//按照attribute排序
common.tm_sort_by_attribute=function ($,list,attribute) {
    var length = list.length;
    // 记录右侧最后一次交换位置
    var lastRightExchangeIndex = 0;
    // 记录左侧最后一次交换位置
    var lastLeftExchangeIndex = 0;
    // 无序数列的右边界，每次比较只需要比到这里为止
    var rightSortBorder = length - 1;
    // 无序数列的左边界，每次比较只需要比到这里为止
    var leftSortBorder = 0;

    for (var i = 0; i < length / 2; i++) {
        var isSorted = true;
        for (var j = i; j < rightSortBorder; j++) {
            if (list[j][attribute] > list[j + 1][attribute]) {
                // [arr[j], arr[j + 1]] = [arr[j + 1], arr[j]];
                var middle = list[j];
                list[j] = list[j+1];
                list[j+1] = middle
                isSorted = false;
                lastRightExchangeIndex = j;
            }
        }
        rightSortBorder = lastRightExchangeIndex;
        if (isSorted) {
            break;
        }
        for (var j = length - i - 1; j > leftSortBorder; j--) {
            if (list[j - 1][attribute] > list[j][attribute]) {
                // [arr[j], arr[j - 1]] = [arr[j - 1], arr[j]];
                var middle = list[j];
                list[j] = list[j-1];
                list[j-1] = middle
                isSorted = false;
                lastLeftExchangeIndex = j;
            }
        }
        leftSortBorder = lastLeftExchangeIndex;
        if (isSorted) {
            break;
        }
    }
}


//国内自动筛选费率按钮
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
        count++
        land_rate_id=data.head__id
        land_rate_label=data.head__rate_geo_desc
        land_rate_name=data.head__rate_mark
        carrier=data.head__carrier
        carrier_id=data.head__carrier_id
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


//国际拖车费率选定合同
actions.tm_road_rate_choose_contract = function ($, namespace, request, response) {

    var query=request.body.aux.query
    var source_location_name=request.body.aux.source_location_name
    var port_of_source_location_name=request.body.aux.port_of_source_location_name
    var port_of_source_location_id=request.body.aux.port_of_source_location_id
    var equipment=request.body.aux.equipment
    var early_pickup_date=request.body.aux.early_pickup_date
    var execute_bu=request.body.aux.execute_bu
    var trailer_rate_label=request.body.aux.trailer_rate_label
    var rows = request.body.selectedRows
    var dispatch_status = request.body.aux.dispatch_status;
    var order_release_id_list=common.arrayList()
    for (var key in query) {
        if (key=='id'){
            order_release_id_list.add(query[key])
        }else{
            order_release_id_list.add(key)
        }
    }
    logmsg("======early_pickup_date为"+new Date(early_pickup_date).getTime())
    logmsg("======生效期的时间戳为"+new Date(rows[0].head__effective_date).getTime())
    logmsg("======勾选费率为"+common.toJson(rows))
    //var attribute=common.tm_get_box_type_para_name($,equipment)
    if (rows.size()!=1){
        throw '请勾选一条费率进行选择!'
    }else{
        if (rows[0].head__source_location_name!=source_location_name){
            throw '始发地不匹配,不能选择此费率'
        }else if(rows[0].head__port_of_source_location_id!=port_of_source_location_id){
            throw '起运港不匹配,不能选择此费率'
        }/*else if(rows[0][attribute]<=0){
            throw '箱型费用小于0,请检查'
        }*/else if(new Date(rows[0].head__effective_date).getTime() > new Date(early_pickup_date).getTime() || new Date(rows[0].head__expiration_date).getTime() < new Date(early_pickup_date).getTime()){
            throw '预计提货时间不在费率有效期内,不能选择此费率'
        }
        if (execute_bu=='CMBU'){

        }else{
            //其他bu暂时和支架一致
            /*if(!common.isNullOrEmpty(trailer_rate_label) && rows[0].head__rate_geo_desc!=trailer_rate_label){
                throw '标号不匹配,不能选择此费率'
            }*/
        }
    }
    var or_list=$.queryService.select("tm_order_release").in("id", order_release_id_list).findAll()
    or_list.forEach(function (or){
        or.trailer_rate_time=or.early_pickup_date
    })
    $.queryService.batchUpdate("tm_order_release", or_list,"trailer_rate_time")

    //更新此费率和承运商
    if (!common.isNullOrEmpty(rows[0].head__carrier)){
        $.queryService.createUpdate("tm_order_release").in("id", order_release_id_list)
            .set("trailer_rate_id", rows[0].head__id)//海国际拖车费率
            .set("trailer_rate_name", rows[0].head__rate_mark)//海国际拖车费率
            .set("trailer_rate_label", rows[0].head__rate_geo_desc)//海国际拖车费率标号
            .set("tc_carrier",rows[0].head__carrier)//承运商
            .set("tc_carrier_id",rows[0].head__carrier_id)
            .set("multimodal_transport",rows[0].head__multimodal_transport)
            .update()
        //查询其他关联费率进行更新
        if(execute_bu!='TBU'){
            //支架不再匹配相关费率
            common.set_other_rate($,rows[0],order_release_id_list)
        }
    }else{
        $.queryService.createUpdate("tm_order_release").in("id", order_release_id_list)
            .set("trailer_rate_id", rows[0].head__id)//海国际拖车费率
            .set("trailer_rate_name", rows[0].head__rate_mark)//海国际拖车费率
            .set("trailer_rate_label", rows[0].head__rate_geo_desc)//海国际拖车费率标号
            .set("multimodal_transport",rows[0].head__multimodal_transport)
            .update()
    }
    //========判断是否调度成功============
    if(dispatch_status=="OR_PLANNED"){
       //如果调度成功，只更新费率，不更新承运商;拖车费率
       var shipmentList=$.queryService.select("tm_shipment_query").in("order_release_id",order_release_id_list)
                                                             .in("shipment_type","1,2").findAll();
       shipmentList.forEach(function (item){
            item.put("carrier",item.carrier)
            item.put("carrier_id",item.carrier_id)
            if (!common.isNullOrEmpty(rows[0].head__carrier_id)) {
               // 区分item.carrier_id是否为空的情况
               if (common.isNullOrEmpty(item.carrier_id)) {
                   // item.carrier_id为空时：仅TBU允许赋值，其他情况报错
                   if (execute_bu == 'TBU') {
                       item.put("carrier", rows[0].head__carrier);
                       item.put("carrier_id", rows[0].head__carrier_id);
                   } else {
                       throw '选中费率的承运商和订单、运单不一致，请重新选择正确的费率或取消调度！';
                   }
               } else {
                   // item.carrier_id不为空时：判断是否与rows[0].carrier_id一致
                   if (item.carrier_id.toString() != rows[0].head__carrier_id.toString()) {
                       throw '选中费率的承运商和订单、运单不一致，请重新选择正确的费率或取消调度！';
                   }
               }
            }
            if(execute_bu=='TBU' && item.complete_status != 'NEW'){
                throw item.shipment_no+'已确认,不能同步费率'
            }
            item.put("trailer_rate_id",rows[0].head__id)//海国际拖车费率
            item.put("trailer_rate_name",rows[0].head__rate_mark)
            item.put("trailer_rate_label",rows[0].head__rate_geo_desc)//海国际拖车费率标号
            item.put("multimodal_transport",rows[0].head__multimodal_transport)
        })
     $.queryService.batchUpdate("tm_shipment",shipmentList,"trailer_rate_id","trailer_rate_name","trailer_rate_label","multimodal_transport","carrier","carrier_id")
        //对应的结算单也更新费率信息
        var settlement_list=$.queryService.select("tm_settlement").in("order_release_id",order_release_id_list)
                                                                    .in("shipment_type","1,2").findAll();
        if(settlement_list.size()>0){
            settlement_list.forEach(function (item){
                item.put("trailer_rate_id",rows[0].head__id)//海国际拖车费率
                item.put("trailer_rate_name",rows[0].head__rate_mark)
                item.put("trailer_rate_label",rows[0].head__rate_geo_desc)//海国际拖车费率标号
                item.put("multimodal_transport",rows[0].head__multimodal_transport)
            })
            $.queryService.batchUpdate("tm_settlement",settlement_list,"trailer_rate_id","trailer_rate_name","trailer_rate_label","multimodal_transport")
        }
        //调用重新计费
       try {
           var sendList=[];//定义object数组
           shipmentList.forEach(function (st){
               sendList.push(st);
           })
           //调用计费方法
           $.createTaskExecutor('tm_billing_by_or_asyn').execute(sendList);

       } catch (e) {
            logmsg("====拖车调用计费方法:"+e)
        }
    }
    response.message="选中成功"
}

//根据箱型返回字段名
common.tm_get_box_type_para_name=function ($,equipment) {
    var order_by=""
    if (equipment=='20GP'){
        order_by = '20gp'
    }else if(equipment=='20DC'){
        order_by = '20dc'
    }else if(equipment=='20OT'){
        order_by = '20ot'
    }else if(equipment=='20FR'){
        order_by = '20fr'
    }else if(equipment=='20RF'){
        order_by = '20rf'
    }else if(equipment=='40GP'){
        order_by = '40gp'
    }else if(equipment=='40DC'){
        order_by = '40dc'
    }else if(equipment=='40HC'){
        order_by = '40hc'
    }else if(equipment=='40RF'){
        order_by = '40rf'
    }else if(equipment=='40RH'){
        order_by = '40rh'
    }else if(equipment=='40OT'){
        order_by = '40ot'
    }else if(equipment=='40FR'){
        order_by = '40fr'
    }else if(equipment=='45GP'){
        order_by = '45gp'
    }else if(equipment=='45HC'){
        order_by = '45hc'
    }else if(equipment=='45RF'){
        order_by = '45rf'
    }else if(equipment=='45RH'){
        order_by = '45rh'
    }else if(equipment=='LCL'){
        order_by = 'lcl'
    }else if(equipment=='AIR'){
        order_by = 'air'
    }else if(equipment=='框架箱'){
        order_by = 'large'
    }else{
        throw '未配置的箱号'+equipment+",请联系管理员"
    }
    return order_by
}

//local_charge(起运港杂费率)费率选定合同
actions.tm_local_charge_rate_choose_contract = function ($, namespace, request, response) {

    var query=request.body.aux.query
    var port_of_source_location_id=request.body.aux.port_of_source_location_id
    var m_etd=request.body.aux.m_etd
    var early_pickup_date=request.body.aux.early_pickup_date
    var sales_area=request.body.aux.sales_area
    var execute_bu=request.body.aux.execute_bu
    var local_charge_rate_label=request.body.aux.local_charge_rate_label
    var rows = request.body.selectedRows
    var dispatch_status = request.body.aux.dispatch_status;
    var order_release_id_list=common.arrayList()
    for (var key in query) {
        if (key=='id'){
            order_release_id_list.add(query[key])
        }else{
            order_release_id_list.add(key)
        }
    }
    logmsg("===订单号为"+order_release_id_list)
    logmsg("======m_etd为"+new Date(m_etd).getTime())
    logmsg("======生效期的时间戳为"+new Date(rows[0].effective_date).getTime())
    logmsg("======勾选费率为"+common.toJson(rows))
    if (rows.size()!=1){
        throw '请勾选一条费率进行选择!'
    }else{
        if (rows[0].port_of_source_location_id!=port_of_source_location_id){
            throw '起运港不匹配,不能选择此费率'
        }/*else if(rows[0].port_of_dest_location_name && rows[0].port_of_dest_location_name!=port_of_dest_location_name){
            throw '目的港不匹配,不能选择此费率'
        }*//*else if(rows[0].equipment!=equipment){
            throw '箱型不匹配,不能选择此费率'
        }*/
        if(execute_bu=='CMBU'){
            if(sales_area=='NA'){
                if(new Date(rows[0].effective_date).getTime() > new Date(early_pickup_date).getTime() || new Date(rows[0].expiration_date).getTime() < new Date(early_pickup_date).getTime()){
                    throw '要求提货时间不在费率有效期内,不能选择此费率'
                }
            }else{
                if(new Date(rows[0].effective_date).getTime() > new Date(m_etd).getTime() || new Date(rows[0].expiration_date).getTime() < new Date(m_etd).getTime()){
                    throw '预计开船时间不在费率有效期内,不能选择此费率'
                }
            }
        }else{
            //其他bu和支架一致
            if(new Date(rows[0].effective_date).getTime() > new Date(m_etd).getTime() || new Date(rows[0].expiration_date).getTime() < new Date(m_etd).getTime()){
                throw '预计开船时间不在费率有效期内,不能选择此费率'
            }
            /*if(!common.isNullOrEmpty(local_charge_rate_label) && rows[0].rate_geo_desc!=local_charge_rate_label){
                throw '标号不匹配,不能选择此费率'
            }*/
        }
    }
    var or_list=$.queryService.select("tm_order_release").in("id", order_release_id_list).findAll()
    if(execute_bu=='CMBU' && sales_area=='NA'){
        or_list.forEach(function (or){
            or.local_charge_rate_time=or.early_pickup_date
        })
        $.queryService.batchUpdate("tm_order_release", or_list,"local_charge_rate_time")
    }else{
        or_list.forEach(function (or){
            or.local_charge_rate_time=or.m_etd
        })
        $.queryService.batchUpdate("tm_order_release", or_list,"local_charge_rate_time")
    }


    //更新此费率和承运商
    $.queryService.createUpdate("tm_order_release").in("id", order_release_id_list)
        .set("local_charge_rate_id", rows[0].id)//local_charge费率
        .set("local_charge_rate_name", rows[0].rate_mark)//local_charge费率
        .set("local_charge_rate_label", rows[0].rate_geo_desc)//local_charge费率标号
        .update()
     //========判断是否调度成功============
    if(dispatch_status=="OR_PLANNED"){
        //如果调度成功，只更新费率，不更新承运商;local_charge费率
        var shipmentList=$.queryService.select("tm_shipment_query").in("order_release_id",order_release_id_list)
                                                              .in("shipment_type","1,2").findAll();
        shipmentList.forEach(function (item){
            if(execute_bu=='TBU' && item.complete_status != 'NEW'){
                throw item.shipment_no+'已确认,不能同步费率'
            }
            item.put("local_charge_rate_id",rows[0].id)//local_charge费率
            item.put("local_charge_rate_name",rows[0].rate_mark)
            item.put("local_charge_rate_label",rows[0].rate_geo_desc)//local_charge费率标号
        })
     $.queryService.batchUpdate("tm_shipment",shipmentList,"local_charge_rate_id","local_charge_rate_name","local_charge_rate_label")
        //对应的结算单也更新费率信息
        var settlement_list=$.queryService.select("tm_settlement").in("order_release_id",order_release_id_list)
                                                                    .in("shipment_type","1,2").findAll();
        if(settlement_list.size()>0){
            settlement_list.forEach(function (item){
                item.put("local_charge_rate_id",rows[0].id)//local_charge费率
                item.put("local_charge_rate_name",rows[0].rate_mark)
                item.put("local_charge_rate_label",rows[0].rate_geo_desc)//local_charge费率标号
            })
            $.queryService.batchUpdate("tm_settlement",settlement_list,"local_charge_rate_id","local_charge_rate_name","local_charge_rate_label")
        }

     //调用重新计费
        try {
          var sendList=[];//定义object数组
          shipmentList.forEach(function (st){
              sendList.push(st);
          })
            //调用计费方法
            $.createTaskExecutor('tm_billing_by_or_asyn').execute(sendList);

        } catch (e) {
             logmsg("===local_charge费率调用计费方法:"+e)
         }
     }
    response.message="选中成功"
}

//海运费率选定合同
actions.tm_ocean_rate_choose_contract = function ($, namespace, request, response) {

    var query=request.body.aux.query
    var port_of_dest_location_name=request.body.aux.port_of_dest_location_name
    var port_of_dest_location_id=request.body.aux.port_of_dest_location_id
    var port_of_source_location_name=request.body.aux.port_of_source_location_name
    var port_of_source_location_id=request.body.aux.port_of_source_location_id
    var equipment=request.body.aux.equipment
    var sales_area=request.body.aux.sales_area
    var early_pickup_date=request.body.aux.early_pickup_date
    var m_etd=common.isNullOrEmpty(request.body.aux.f_etd)?request.body.aux.m_etd:request.body.aux.f_etd
    var execute_bu=request.body.aux.execute_bu
    var ocean_rate_label=request.body.aux.ocean_rate_label
    var dispatch_status = request.body.aux.dispatch_status;
    var rows = request.body.selectedRows
    var order_release_id_list=common.arrayList()
    for (var key in query) {
        if (key=='id'){
            order_release_id_list.add(query[key])
        }else{
            order_release_id_list.add(key)
        }
    }
    logmsg("===订单号为"+order_release_id_list)
    logmsg("======m_etd为"+new Date(m_etd).getTime())
    logmsg("======生效期的时间戳为"+new Date(rows[0].effective_date).getTime())
    logmsg("======勾选费率为"+common.toJson(rows))
    if (rows.size()!=1){
        throw '请勾选一条费率进行选择!'
    }else{
        if (rows[0].port_of_dest_location_id!=port_of_dest_location_id){
            throw '目的港不匹配,不能选择此费率'
        }else if(rows[0].port_of_source_location_id!=port_of_source_location_id){
            throw '起运港不匹配,不能选择此费率'
        }/*else if(rows[0].equipment!=equipment){
            throw '箱型不匹配,不能选择此费率'
        }*/
        if(execute_bu=='CMBU'){
            if(sales_area=='NA'){
                if(new Date(rows[0].effective_date).getTime() > new Date(early_pickup_date).getTime() || new Date(rows[0].expiration_date).getTime() < new Date(early_pickup_date).getTime()){
                    throw '要求提货时间不在费率有效期内,不能选择此费率'
                }
            }else{
                if(new Date(rows[0].effective_date).getTime() > new Date(m_etd).getTime() || new Date(rows[0].expiration_date).getTime() < new Date(m_etd).getTime()){
                    throw '预计开船时间不在费率有效期内,不能选择此费率'
                }
            }
        }else{
            //其他bu和支架一致
            if(new Date(rows[0].effective_date).getTime() > new Date(m_etd).getTime() || new Date(rows[0].expiration_date).getTime() < new Date(m_etd).getTime()){
                throw '预计开船时间不在费率有效期内,不能选择此费率'
            }
            /*if(!common.isNullOrEmpty(ocean_rate_label) && rows[0].rate_geo_desc!=ocean_rate_label){
                throw '标号不匹配,不能选择此费率'
            }*/
        }
    }

    var or_list=$.queryService.select("tm_order_release").in("id", order_release_id_list).findAll()
    if(execute_bu=='CMBU' && sales_area=='NA'){
        or_list.forEach(function (or){
            or.ocean_rate_time=or.early_pickup_date
        })
        $.queryService.batchUpdate("tm_order_release", or_list,"ocean_rate_time")
    }else{
        or_list.forEach(function (or){
            or.ocean_rate_time=or.m_etd
        })
        $.queryService.batchUpdate("tm_order_release", or_list,"ocean_rate_time")
    }
    //更新此费率和承运商
    if(common.isNullOrEmpty(rows[0].carrier)){
        $.queryService.createUpdate("tm_order_release").in("id", order_release_id_list)
            .set("ocean_rate_id", rows[0].id)//海运费率
            .set("ocean_rate_name", rows[0].rate_mark)//海运费率
            .set("ocean_rate_label", rows[0].rate_geo_desc)//海运费率标号
            .set("quotation_form", rows[0].quotation_form)//报价方式
            .set("rate_etd",m_etd)
            .update()
    }else{
        $.queryService.createUpdate("tm_order_release").in("id", order_release_id_list)
            .set("ocean_rate_id", rows[0].id)//海运费率
            .set("ocean_rate_name", rows[0].rate_mark)//海运费率
            .set("ocean_rate_label", rows[0].rate_geo_desc)//海运费率标号
            .set("quotation_form", rows[0].quotation_form)//报价方式
            .set("carrier",rows[0].carrier)//承运商
            .set("rate_etd",m_etd)
            .set("carrier_id",rows[0].carrier_id)
            .update()
        //查询其他关联费率进行更新
        if(execute_bu!='TBU'){
            //支架不再匹配相关费率
            common.set_other_rate($,rows[0],order_release_id_list)
        }

    }
    //========判断是否调度成功============
    if(dispatch_status=="OR_PLANNED"){
        //如果调度成功，只更新费率，不更新承运商;海运费率
        var shipmentList=$.queryService.select("tm_shipment_query").in("order_release_id",order_release_id_list)
                                                            .in("shipment_type","3,5,6,7").findAll();
      shipmentList.forEach(function (item){
            item.put("carrier",item.carrier)
            item.put("carrier_id",item.carrier_id)
            if (!common.isNullOrEmpty(rows[0].carrier_id)) {
                  // 区分item.carrier_id是否为空的情况
                  if (common.isNullOrEmpty(item.carrier_id)) {
                      // item.carrier_id为空时：仅TBU允许赋值，其他情况报错
                      if (execute_bu == 'TBU') {
                          item.put("carrier", rows[0].carrier);
                          item.put("carrier_id", rows[0].carrier_id);
                      } else {
                          throw '选中费率的承运商和订单、运单不一致，请重新选择正确的费率或取消调度！';
                      }
                  } else {
                      // item.carrier_id不为空时：判断是否与rows[0].carrier_id一致
                      if (item.carrier_id.toString() != rows[0].carrier_id.toString()) {
                          throw '选中费率的承运商和订单、运单不一致，请重新选择正确的费率或取消调度！';
                      }
                  }
            }
            if(execute_bu=='TBU' && item.complete_status != 'NEW'){
                  throw item.shipment_no+'已确认,不能同步费率'
            }
            item.put("ocean_rate_id",rows[0].id)//海运费率
            item.put("ocean_rate_name",rows[0].rate_mark)
            item.put("ocean_rate_label",rows[0].rate_geo_desc)//海运费率标号
            item.put("quotation_form",rows[0].quotation_form)//报价方式
        })
     $.queryService.batchUpdate("tm_shipment",shipmentList,"ocean_rate_id","ocean_rate_name","ocean_rate_label","quotation_form","carrier","carrier_id")
        //对应的结算单也更新费率信息
        var settlement_list=$.queryService.select("tm_settlement").in("order_release_id",order_release_id_list)
            .in("shipment_type","3,5,6,7").findAll();
        if(settlement_list.size()>0){
            settlement_list.forEach(function (item){
                item.put("ocean_rate_id",rows[0].id)//海运费率
                item.put("ocean_rate_name",rows[0].rate_mark)
                item.put("ocean_rate_label",rows[0].rate_geo_desc)//海运费率标号
                item.put("quotation_form",rows[0].quotation_form)//报价方式
            })
            $.queryService.batchUpdate("tm_settlement",settlement_list,"ocean_rate_id","ocean_rate_name","ocean_rate_label","quotation_form")
        }

        //调用重新计费
        try {
            //调用计费方法
            var sendList=[];//定义object数组
            shipmentList.forEach(function (st){
                sendList.push(st);
            })
            //调用计费方法
            $.createTaskExecutor('tm_billing_by_or_asyn').execute(sendList);
        } catch (e) {
            logmsg("====海运费率调用计费方法:"+e)
        }
    }
    response.message="选中成功"
}
//国际目的段费率选定合同
actions.tm_ocean_dest_rate_choose_contract = function ($, namespace, request, response) {

    var query=request.body.aux.query
    var port_of_dest_location_name=request.body.aux.port_of_dest_location_name
    var port_of_dest_location_id=request.body.aux.port_of_dest_location_id
    var dest_location_name=request.body.aux.dest_location_name
    var equipment=request.body.aux.equipment
    var m_eta=request.body.aux.m_eta
    var execute_bu=request.body.aux.execute_bu
    var ocean_dest_rate_label=request.body.aux.ocean_dest_rate_label
    var rows = request.body.selectedRows
    var dispatch_status = request.body.aux.dispatch_status;
    var order_release_id_list=common.arrayList()
    for (var key in query) {
        if (key=='id'){
            order_release_id_list.add(query[key])
        }else{
            order_release_id_list.add(key)
        }
    }
    logmsg("===订单号为"+order_release_id_list)
    logmsg("======m_eta为"+new Date(m_eta).getTime())
    logmsg("======生效期的时间戳为"+new Date(rows[0].effective_date).getTime())
    logmsg("======勾选费率为"+common.toJson(rows))
    logmsg("======订单上的目的地为"+dest_location_name)
    logmsg("======费率上的的目的地为"+rows[0].dest_location_name)
    if (rows.size()!=1){
        throw '请勾选一条费率进行选择!'
    }else{
        if (rows[0].port_of_dest_location_id!=port_of_dest_location_id){
            throw '目的港不匹配,不能选择此费率'
        }else if(!common.isNullOrEmpty(dest_location_name) && !common.isNullOrEmpty(rows[0].dest_location_name) && rows[0].dest_location_name!=dest_location_name){
            throw '目的地不匹配,不能选择此费率'
        }else if((!common.isNullOrEmpty(dest_location_name) && common.isNullOrEmpty(rows[0].dest_location_name)) || (common.isNullOrEmpty(dest_location_name) && !common.isNullOrEmpty(rows[0].dest_location_name))){
            throw '目的地不匹配存在一方为空,不能选择此费率'
        }/*else if(rows[0].equipment!=equipment){
            throw '箱型不匹配,不能选择此费率'
        }*/else if(new Date(rows[0].effective_date).getTime() > new Date(m_eta).getTime() || new Date(rows[0].expiration_date).getTime() < new Date(m_eta).getTime()){
            throw '预计到港时间不在费率有效期内,不能选择此费率'
        }
        if(execute_bu=='CMBU'){

        }else{
            //其他bu和支架一致
            /*if(!common.isNullOrEmpty(ocean_dest_rate_label) && rows[0].rate_geo_desc!=ocean_dest_rate_label){
                throw '标号不匹配,不能选择此费率'
            }*/
        }
    }
    var or_list=$.queryService.select("tm_order_release").in("id", order_release_id_list).findAll()
    or_list.forEach(function (or){
        or.ocean_dest_rate_time=or.m_eta
    })
    $.queryService.batchUpdate("tm_order_release", or_list,"ocean_dest_rate_time")
    //更新此费率和承运商
    if(common.isNullOrEmpty(rows[0].carrier)){
        $.queryService.createUpdate("tm_order_release").in("id", order_release_id_list)
            .set("ocean_dest_rate_id", rows[0].id)//海运费率
            .set("ocean_dest_rate_name", rows[0].rate_mark)//海运费率
            .set("ocean_dest_rate_label", rows[0].rate_geo_desc)//海运费率标号
            .update()
    }else{
        $.queryService.createUpdate("tm_order_release").in("id", order_release_id_list)
            .set("ocean_dest_rate_id", rows[0].id)//海运费率
            .set("ocean_dest_rate_name", rows[0].rate_mark)//海运费率
            .set("ocean_dest_rate_label", rows[0].rate_geo_desc)//海运费率标号
            .set("abroad_carrier",rows[0].carrier)//承运商
            .set("abroad_carrier_id",rows[0].carrier_id)
            .update()
        //查询其他关联费率进行更新
        if(execute_bu!='TBU'){
            //支架不再匹配相关费率
            common.set_other_rate($,rows[0],order_release_id_list)
        }

    }
     //========判断是否调度成功============
     if(dispatch_status=="OR_PLANNED"){
        //如果调度成功，只更新费率，不更新承运商;海运费率
        var shipmentList=$.queryService.select("tm_shipment_query").in("order_release_id",order_release_id_list)
                                                              .in("shipment_type","4,7").findAll();
        shipmentList.forEach(function (item){
                item.put("carrier",item.carrier)
                item.put("carrier_id",item.carrier_id)
                if (!common.isNullOrEmpty(rows[0].carrier_id)) {
                    // 区分item.carrier_id是否为空的情况
                    if (common.isNullOrEmpty(item.carrier_id)) {
                        // item.carrier_id为空时：仅TBU允许赋值，其他情况报错
                        if (execute_bu == 'TBU') {
                            item.put("carrier", rows[0].carrier);
                            item.put("carrier_id", rows[0].carrier_id);
                        } else {
                            throw '选中费率的承运商和订单、运单不一致，请重新选择正确的费率或取消调度！';
                        }
                    } else {
                        // item.carrier_id不为空时：判断是否与rows[0].carrier_id一致
                        if (item.carrier_id.toString() != rows[0].carrier_id.toString()) {
                            throw '选中费率的承运商和订单、运单不一致，请重新选择正确的费率或取消调度！';
                        }
                    }
                }
                if(execute_bu=='TBU' && item.complete_status != 'NEW'){
                        throw item.shipment_no+'已确认,不能同步费率'
                }
            item.put("ocean_dest_rate_id",rows[0].id)//海运费率
            item.put("ocean_dest_rate_name",rows[0].rate_mark)
            item.put("ocean_dest_rate_label",rows[0].rate_geo_desc)//海运费率标号
        })
        $.queryService.batchUpdate("tm_shipment",shipmentList,"ocean_dest_rate_id","ocean_dest_rate_name","ocean_dest_rate_label","carrier","carrier_id")
         //对应的结算单也更新费率信息
         var settlement_list=$.queryService.select("tm_settlement").in("order_release_id",order_release_id_list)
                                                                    .in("shipment_type","4,7").findAll();
         if(settlement_list.size()>0){
             settlement_list.forEach(function (item){
                 item.put("ocean_dest_rate_id",rows[0].id)//海运费率
                 item.put("ocean_dest_rate_name",rows[0].rate_mark)
                 item.put("ocean_dest_rate_label",rows[0].rate_geo_desc)//海运费率标号
             })
             $.queryService.batchUpdate("tm_settlement",settlement_list,"ocean_dest_rate_id","ocean_dest_rate_name","ocean_dest_rate_label")
         }
         //调用重新计费
        try {
            //调用计费方法
            var sendList=[];//定义object数组
            shipmentList.forEach(function (st){
                sendList.push(st);
            })
            //调用计费方法
            $.createTaskExecutor('tm_billing_by_or_asyn').execute(sendList);
        } catch (e) {
             logmsg("====海运费率调用计费方法:"+e)
         }
     }
    response.message="选中成功"
}


//国际订单自动筛选费率按钮
actions.tm_automatically_choose_contracts = function ($, namespace, request, response) {
    var rows = request.body.selectedRows
    logmsg("====国际订单筛选费率进来的数据为"+common.toJson(rows))
    var query = request.body.aux.query
    logmsg("====订单id的值为"+common.toJson(query))
    var order_release_id_list=common.arrayList()
    for (var key in query) {
        if (key=='id'){
            if(!common.isNullOrEmpty(query[key])){
                order_release_id_list.add(query[key])
            }
        }else{
            if(!common.isNullOrEmpty(key)){
                order_release_id_list.add(key)
            }
        }
    }
    logmsg("====最终订单的id为"+order_release_id_list)
    var multi_time_flag=false
    if(order_release_id_list.size()>1){
        multi_time_flag=true
    }
    logmsg("====multi_time_flag"+multi_time_flag)
    logmsg("====进来的数据为"+common.toJson(rows))
    //筛选国际拖车费率
    var road_rate_list=common.tm_road_rate_mate($,rows[0],common.hashMap(),true,multi_time_flag,order_release_id_list)
    logmsg("=====road_rate_list为"+common.toJson(road_rate_list))
    //筛选起运港杂费率
    var local_charge_rate_list=common.tm_local_charge_rate_mate($,rows[0],true,common.hashMap(),multi_time_flag,order_release_id_list)
    logmsg("=====local_charge_rate_list为"+common.toJson(local_charge_rate_list))
    //筛选国际运输费率
    var ocean_rate_list=common.tm_ocean_rate_mate($,rows[0],true,common.hashMap(),"match",multi_time_flag,order_release_id_list)
    logmsg("=====ocean_rate_list为"+common.toJson(ocean_rate_list))

    //筛选国际目的段费率
    var ocean_dest_rate_list=common.tm_ocean_dest_rate_mate($,rows[0],true,common.hashMap(),"match",multi_time_flag,order_release_id_list)
    logmsg("=====ocean_dest_rate_list为"+common.toJson(ocean_dest_rate_list))

    response.code = 'dataset_set'
    response.data = common.createDataset(
        {
            name: 'road_rate_search',
            value: {
                rows: road_rate_list
            }
        },
        {
            name: 'ocean_rate_search',
            value: {
                rows: ocean_rate_list
            }
        },
        {
            name: 'local_charge_rate_search',
            value: {
                rows: local_charge_rate_list
            }
        },
        {
            name: 'ocean_dest_rate_search',
            value: {
                rows: ocean_dest_rate_list
            }
        }

    )


}

//国际拖车费率匹配
common.tm_road_rate_mate=function ($,order_release,check_map,ignore_carrier,multi_time_flag,order_release_id_list) {
    logmsg("=====订单信息为"+common.toJson(order_release))
    var match_flag=true;
    if (common.isNullOrEmpty(order_release.early_pickup_date)){
        //throw '要求提货时间不能为空'
        match_flag=false
        if(multi_time_flag){
            var null_count=$.queryService.select("tm_order_release").in("id",order_release_id_list).isNull("early_pickup_date").count()
            if(null_count>0){
                match_flag=false
            }
        }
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
            if (check_list[n].id.toString() == order_release.source_location_id.toString()) {
                order_release.source_location_id=check_list[n].id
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
            throw '系统中不存在的提货地点:'+order_release.source_location_id
        }
    }else{
        //throw '提货地点为空'
        match_flag=false
    }
    if (!common.isNullOrEmpty(order_release.port_of_source_location_id)){
        var check_list = common.arrayList();
        if (!check_map[order_release.port_of_source_location_id]) {
            //没有此类数据
            check_map[order_release.port_of_source_location_id] = $.queryService.select("md_location_with_contact_query").eq("id",order_release.port_of_source_location_id).findAll();
        }
        check_list = check_map[order_release.port_of_source_location_id];
        var check_flag = true;
        for (var n = 0; n < check_list.length; n++) {
            if (check_list[n].id == order_release.port_of_source_location_id) {
                order_release.port_of_source_location_name=check_list[n].name
                check_flag = false;
                break;
            }
        }
        if (check_flag) {
            throw '系统中不存在的起运港:'+order_release.port_of_source_location_id
        }
    }else{
       // throw '起运港为空'
        match_flag=false
    }
    if (!common.isNullOrEmpty(order_release.equipment)){
        //基础数据校验
        var check_list = common.arrayList();
        if (!check_map[order_release.equipment]) {
            //没有此类数据
            check_map[order_release.equipment]= $.queryService.select("md_equipment_truck_and_box_query").eq("name",order_release.equipment).findAll();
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
            throw '系统中不存在的箱型:'+order_release.equipment
        }
    }else{
        //throw '箱型为空'
        match_flag=false

    }
    if(match_flag){
        //匹配的字段不为空
        if (ignore_carrier){
            //忽略承运商条件/没有承运商
            var rate_list=$.queryService.select("tm_basic_rate_line_with_head")
                .eq("equipment",order_release.equipment)
                .eq("head__rate_name","国际拖车费率")
                .ne("head__data_source","TMS4")
                .eq("head__source_location_id",order_release.source_location_id)
                .eq("head__port_of_source_location_id",order_release.port_of_source_location_id)
                .eq("head__execute_bu",order_release.execute_bu)
                .eq("head__rate_status","1")
            if(multi_time_flag){
                var early_time_list=$.queryService.select("tm_order_release").in("id",order_release_id_list).orderBy("early_pickup_date", "ASC").findAll("early_pickup_date")
                var min_early_pickup_date=early_time_list[0].early_pickup_date
                var max_early_pickup_date=early_time_list[early_time_list.length-1].early_pickup_date
                rate_list=rate_list.le("head__effective_date",min_early_pickup_date).ge("head__expiration_date",max_early_pickup_date)
            }else{
                rate_list=rate_list.le("head__effective_date",order_release.early_pickup_date).ge("head__expiration_date",order_release.early_pickup_date)
            }
            if(order_release.execute_bu=='CMBU'){
                rate_list=rate_list.orderBy("price", "ASC").findAll()
            }else{
                //其他bu条件和支架一致
                /*if(!common.isNullOrEmpty(order_release.trailer_rate_label)){
                    rate_list=rate_list.eq("head__rate_geo_desc",order_release.trailer_rate_label).orderBy("price", "ASC").findAll()
                }else{
                    rate_list=rate_list.orderBy("price", "ASC").findAll()
                }*/
                rate_list=rate_list.orderBy("price", "ASC").findAll()

            }
            logmsg("=====费率筛选出的list为"+common.toJson(rate_list))
            if (rate_list.length==1){
                order_release.trailer_rate_id=rate_list[0].head__id
                order_release.trailer_rate_name=rate_list[0].head__rate_mark
                order_release.trailer_rate_label=rate_list[0].head__rate_geo_desc
                if(common.isNullOrEmpty(rate_list[0].head__carrier)){
                    //承运商为空,不更新承运商
                }else{
                    order_release.tc_carrier=rate_list[0].head__carrier
                    order_release.tc_carrier_id=rate_list[0].head__carrier_id
                    common.get_other_rate($,rate_list[0],order_release)
                }
                order_release.multimodal_transport=rate_list[0].head__multimodal_transport

            }
            //var  show_rate_list=common.get_tm_basic_rate($,rate_list)
            return rate_list
        }else{
            //订单有承运商
            var rate_list=$.queryService.select("tm_basic_rate_line_with_head")
                .eq("equipment",order_release.equipment)
                .eq("head__rate_name","国际拖车费率")
                .ne("head__data_source","TMS4")
                .eq("head__source_location_id",order_release.source_location_id)
                .eq("head__port_of_source_location_id",order_release.port_of_source_location_id)
                .eq("head__execute_bu",order_release.execute_bu)
                .eq("head__rate_status","1")
                .le("head__effective_date",order_release.early_pickup_date)
                .ge("head__expiration_date",order_release.early_pickup_date)
            if(order_release.execute_bu=='CMBU'){
                rate_list=rate_list.orderBy("price", "ASC").findAll()
            }else{
                //其他bu条件和支架一致
                if(!common.isNullOrEmpty(order_release.trailer_rate_label)){
                    rate_list=rate_list.eq("head__rate_geo_desc",order_release.trailer_rate_label).orderBy("price", "ASC").findAll()
                }else{
                    rate_list=rate_list.orderBy("price", "ASC").findAll()
                }
            }
            logmsg("=====查到的费率列表为"+common.toJson(rate_list))
            logmsg("=====rate_list"+rate_list.length)
            if (rate_list.length==1){
                order_release.trailer_rate_id=rate_list[0].head__id
                order_release.trailer_rate_name=rate_list[0].head__rate_mark
                order_release.trailer_rate_label=rate_list[0].head__rate_geo_desc
                order_release.multimodal_transport=rate_list[0].head__multimodal_transport
                if(common.isNullOrEmpty(rate_list[0].carrier)){
                    //承运商为空,不更新承运商
                }else{
                    order_release.tc_carrier=rate_list[0].head__carrier
                    order_release.tc_carrier_id=rate_list[0].head__carrier_id
                    common.get_other_rate($,rate_list[0],order_release)
                }
            }
            //var  show_rate_list=common.get_tm_basic_rate($,rate_list)
            return rate_list
        }
    }else{
        return common.arrayList()
    }
}

//国际localCharge费率匹配
common.tm_local_charge_rate_mate = function ($,order_release,ignore_carrier,check_map,multi_time_flag,order_release_id_list){
    logmsg("==========local_charge_rate_mate========start=======");
    var return_list = common.arrayList();
    var port_of_source_location_name = order_release.port_of_source_location_name;  //起运港
    var port_of_source_location_id= order_release.port_of_source_location_id;  //起运港
    var port_of_dest_location_name = order_release.port_of_dest_location_name;  //目的港
    var port_of_dest_location_id = order_release.port_of_dest_location_id;  //目的港
    var early_pickup_date = order_release.early_pickup_date;  //要求提货时间
    var equipment = order_release.equipment;  //箱型
    var m_etd = order_release.m_etd;  //预计开船时间

    var match_flag=true;
    //数据校验
    if(common.isNullOrEmpty(equipment)){
        //throw '箱型不能为空'
        match_flag=false
    }
    if(common.isNullOrEmpty(port_of_source_location_name) && order_release.inco_term && order_release.inco_term!='FCA'){
        //throw '起运港不能为空'
        match_flag=false
    }
    if(order_release.execute_bu=='CMBU' && order_release.sales_area=='NA'){
        if(common.isNullOrEmpty(early_pickup_date)){
            //throw '要求提货时间不能为空'
            match_flag=false
        }
        if(multi_time_flag){
            var null_count=$.queryService.select("tm_order_release").in("id",order_release_id_list).isNull("early_pickup_date").count()
            if(null_count>0){
                match_flag=false
            }
        }
    }else{
        if(common.isNullOrEmpty(m_etd)){
            //throw '预计开船时间不能为空'
            match_flag=false
        }
        if(multi_time_flag){
            var null_count=$.queryService.select("tm_order_release").in("id",order_release_id_list).isNull("m_etd").count()
            if(null_count>0){
                match_flag=false
            }
        }
    }
    if(match_flag){
        // 2、匹配费率
        logmsg("====是否为导入匹配"+ignore_carrier)
        if (ignore_carrier) {
            // 2.1、自动筛选逻辑
            var local_charge_rate_list=common.arrayList()
            var local_charge_rate_list2=common.arrayList()
            var local_charge_rate_list1 = $.queryService.select("tm_basic_rate_line_with_head")
                .eq("head__rate_name","国际起运港港杂费")
                .eq("head__port_of_source_location_id",port_of_source_location_id) //始发地
                .ne("head__data_source","TMS4")
                .eq("equipment",equipment)  //箱型
                .eq("head__execute_bu",order_release.execute_bu)
                .eq("head__rate_status","1")
            if(order_release.execute_bu=='CMBU'){
                if(order_release.sales_area=='NA'){
                    if(multi_time_flag){
                        var early_time_list=$.queryService.select("tm_order_release").in("id",order_release_id_list).orderBy("early_pickup_date", "ASC").findAll("early_pickup_date")
                        var min_early_pickup_date=early_time_list[0].early_pickup_date
                        var max_early_pickup_date=early_time_list[early_time_list.length-1].early_pickup_date
                        local_charge_rate_list1=local_charge_rate_list1.le('head__effective_date',min_early_pickup_date).ge('head__expiration_date',max_early_pickup_date).findAll()
                    }else{
                        local_charge_rate_list1=local_charge_rate_list1.le('head__effective_date',early_pickup_date).ge('head__expiration_date',early_pickup_date).findAll()
                    }
                }else{
                    if(multi_time_flag){
                        var early_time_list=$.queryService.select("tm_order_release").in("id",order_release_id_list).orderBy("m_etd", "ASC").findAll("m_etd")
                        var min_m_etd=early_time_list[0].m_etd
                        var max_m_etd=early_time_list[early_time_list.length-1].m_etd
                        local_charge_rate_list1=local_charge_rate_list1.le('head__effective_date',min_m_etd).ge('head__expiration_date',max_m_etd).findAll()
                    }else{
                        local_charge_rate_list1=local_charge_rate_list1.le('head__effective_date',m_etd).ge('head__expiration_date',m_etd).findAll()
                    }
                }
            }else{
                //其他bu和支架一致
                local_charge_rate_list1=local_charge_rate_list1.le('head__effective_date',m_etd).ge('head__expiration_date',m_etd)
                /*if(!common.isNullOrEmpty(order_release.local_charge_rate_label)){
                    local_charge_rate_list1=local_charge_rate_list1.eq("head__rate_geo_desc",order_release.local_charge_rate_label)
                }else{
                    local_charge_rate_list1=local_charge_rate_list1
                }*/
                //目的港为空
                if(common.isNullOrEmpty(order_release.port_of_dest_location_id)){
                    local_charge_rate_list1=local_charge_rate_list1.isNull("head__port_of_dest_location_id").findAll()
                }else{
                    local_charge_rate_list2=local_charge_rate_list1.isNull("head__port_of_dest_location_id").findAll()
                    local_charge_rate_list1=local_charge_rate_list1.eq("head__port_of_dest_location_id",order_release.port_of_dest_location_id).findAll()
                    if(local_charge_rate_list1.size()<=0){
                        local_charge_rate_list.addAll(local_charge_rate_list2)
                    }
                }
            }
            if (local_charge_rate_list1.length){
                local_charge_rate_list.addAll(local_charge_rate_list1)
            }
            if (local_charge_rate_list.length){
                common.tm_sort_by_attribute($,local_charge_rate_list,"price")
                logmsg("====自动筛选的localcharge费率为"+common.toJson(local_charge_rate_list))
            }
            var  show_rate_list=common.get_tm_basic_rate($,local_charge_rate_list)
            return show_rate_list
        }else {
            // 2.2、订单导入逻辑
            logmsg("===目的港是否为空"+common.isNullOrEmpty(port_of_dest_location_id))
            if(common.isNullOrEmpty(port_of_dest_location_id)){
                logmsg("目的港为空")
                //目的港为空
                var local_charge_rate_list = $.queryService.select("tm_basic_rate_line_with_head")
                    .eq("head__rate_name","国际起运港港杂费")
                    .ne("head__data_source","TMS4")
                    .eq("head__port_of_source_location_id",port_of_source_location_id) //始发港
                    .isNull("head__port_of_dest_location_id")
                    .eq("head__equipment",equipment)  //箱型
                    .eq("head__execute_bu",order_release.execute_bu)
                    .eq("head__rate_status","1")
                if(order_release.execute_bu=='CMBU'){
                    if(order_release.sales_area=='NA'){
                        local_charge_rate_list=local_charge_rate_list.le('head__effective_date',early_pickup_date).ge('head__expiration_date',early_pickup_date).findAll()
                    }else{
                        local_charge_rate_list=local_charge_rate_list.le('head__effective_date',m_etd).ge('head__expiration_date',m_etd).findAll()
                    }
                }else{
                    //其他bu和支架的暂用一致的
                    local_charge_rate_list=local_charge_rate_list.le('head__effective_date',m_etd).ge('head__expiration_date',m_etd)
                    if(!common.isNullOrEmpty(order_release.local_charge_rate_label)){
                        local_charge_rate_list=local_charge_rate_list.eq("head__rate_geo_desc",order_release.local_charge_rate_label).findAll()
                    }else{
                        local_charge_rate_list=local_charge_rate_list.findAll()
                    }
                }
                if (local_charge_rate_list.length){
                    common.tm_sort_by_attribute($,local_charge_rate_list,"price")
                    if (local_charge_rate_list.length==1){
                        order_release.local_charge_rate_id=local_charge_rate_list[0].head__id
                        order_release.local_charge_rate_name=local_charge_rate_list[0].head__rate_mark
                        order_release.local_charge_rate_label=local_charge_rate_list[0].head__rate_geo_desc
                        if(!common.isNullOrEmpty(local_charge_rate_list[0].head__carrier_id)){
                            common.get_other_rate($,local_charge_rate_list[0],order_release)
                        }
                    }
                }
            }else{
                //目的港不为空
                logmsg("===目的港不为空")
                var local_charge_rate_list = $.queryService.select("tm_basic_rate_line_with_head")
                    .eq("head__rate_name","国际起运港港杂费")
                    .eq("head__port_of_source_location_id",port_of_source_location_id) //始发港
                    .eq("head__port_of_dest_location_id",port_of_dest_location_id) //目的港
                    .eq("equipment",equipment)  //箱型
                    .eq("head__execute_bu",order_release.execute_bu)
                    .eq("head__rate_status","1")
                    .ne("head__data_source","TMS4")
                if(order_release.execute_bu=='CMBU'){
                    if(order_release.sales_area=='NA'){
                        local_charge_rate_list=local_charge_rate_list.le('head__effective_date',early_pickup_date).ge('head__expiration_date',early_pickup_date).findAll()
                    }else{
                        local_charge_rate_list=local_charge_rate_list.le('head__effective_date',m_etd).ge('head__expiration_date',m_etd).findAll()
                    }
                }else{
                    //其他bu和支架的暂用一致的
                    local_charge_rate_list=local_charge_rate_list.le('head__effective_date',m_etd).ge('head__expiration_date',m_etd)
                    if(!common.isNullOrEmpty(order_release.local_charge_rate_label)){
                        local_charge_rate_list=local_charge_rate_list.eq("head__rate_geo_desc",order_release.local_charge_rate_label).findAll()
                    }else{
                        local_charge_rate_list=local_charge_rate_list.findAll()
                    }
                }
                if (local_charge_rate_list.length){
                    logmsg("====使用目的港匹配local费率了")
                    logmsg("====local_charge_rate_list为"+local_charge_rate_list)
                    common.tm_sort_by_attribute($,local_charge_rate_list,"price")
                    order_release.local_charge_rate_id=local_charge_rate_list[0].head__id
                    order_release.local_charge_rate_name=local_charge_rate_list[0].head__rate_mark
                    order_release.local_charge_rate_label=local_charge_rate_list[0].head__rate_geo_desc
                    if(!common.isNullOrEmpty(local_charge_rate_list[0].head__carrier_id)){
                        common.get_other_rate($,local_charge_rate_list[0],order_release)
                    }
                }else{
                    //使用目的港匹配不到则使用目的港为null的进行匹配
                    local_charge_rate_list = $.queryService.select("tm_basic_rate_line_with_head")
                        .eq("head__rate_name","国际起运港港杂费")
                        .eq("head__port_of_source_location_id",port_of_source_location_id) //始发港
                        .ne("head__data_source","TMS4")
                        .isNull("head__port_of_dest_location_id")
                        .eq("head__equipment",equipment)  //箱型
                    if(order_release.execute_bu=='CMBU'){
                        if(order_release.sales_area=='NA'){
                            local_charge_rate_list=local_charge_rate_list.le('head__effective_date',early_pickup_date).ge('head__expiration_date',early_pickup_date).findAll()
                        }else{
                            local_charge_rate_list=local_charge_rate_list.le('head__effective_date',m_etd).ge('head__expiration_date',m_etd).findAll()
                        }
                    }else{
                        //其他bu和支架的暂用一致的
                        local_charge_rate_list=local_charge_rate_list.le('head__effective_date',m_etd).ge('head__expiration_date',m_etd)
                        if(!common.isNullOrEmpty(order_release.local_charge_rate_label)){
                            local_charge_rate_list=local_charge_rate_list.eq("head__rate_geo_desc",order_release.local_charge_rate_label).findAll()
                        }else{
                            local_charge_rate_list=local_charge_rate_list.findAll()
                        }
                    }
                    if (local_charge_rate_list.length){
                        common.tm_sort_by_attribute($,local_charge_rate_list,"price")
                        if (local_charge_rate_list.length==1){
                            order_release.local_charge_rate_id=local_charge_rate_list[0].head__id
                            order_release.local_charge_rate_name=local_charge_rate_list[0].head__rate_mark
                            order_release.local_charge_rate_label=local_charge_rate_list[0].head__rate_geo_desc
                            if(!common.isNullOrEmpty(local_charge_rate_list[0].head__carrier_id)){
                                common.get_other_rate($,local_charge_rate_list[0],order_release)
                            }
                        }
                    }
                }
            }
        }
    }else{
        return common.arrayList()
    }

    logmsg("==========local_charge_rate_mate========end=========");
}
//local_charge费率和海运费率排序的公共方法
common.tm_get_min_local_charge_rate_list=function ($,list,type){
    if (type=='local'){
        list.forEach(function (item){
            var count=parseFloat(item.customs_charges)+parseFloat(item.thc)+parseFloat(item.booking_fees)+parseFloat(item.doc_fees)+parseFloat(item.seal_fees)
                +parseFloat(item.vgm)+parseFloat(item.manifest_fees)+parseFloat(item.security_fees)+parseFloat(item.port_charges)+parseFloat(item.slotting_fees)+parseFloat(item.per_container_fees)+parseFloat(item.per_vote_fees)
            logmsg("====查询的local费率总和为"+count)
            item.put("calculate",count)
        })
    }else if(type=='ocean'){
        list.forEach(function (item){
            var count=parseFloat(item.sea_container_fees)+parseFloat(item.sea_vote_fees)+parseFloat(item.air_unit_price)+parseFloat(item.air_single_vote)+parseFloat(item.land_unit_price)
                +parseFloat(item.land_single_vote)+parseFloat(item.rail_unit_price)+parseFloat(item.rail_single_vote)+parseFloat(item.operation_fees)
            logmsg("====查询的海运费率费率总和为"+count)
            item.put("calculate",count)
        })
    }else if(type=='ocean_dest'){
        list.forEach(function (item){
            var count=parseFloat(item.dest_per_container)+parseFloat(item.dest_per_bl)+parseFloat(item.dest_trailer_fees)
            logmsg("====查询的国际目的段率费率总和为"+count)
            item.put("calculate",count)
        })
    }
    var length=list.size()
    for (var i = 0; i < length - 1; i++) {
        for (var j = 0; j < length - i - 1; j++) {
            var obj1 = list[j];
            var obj2 = list[j + 1];
            if (parseFloat(obj1.calculate) > parseFloat(obj2.calculate)){
                list[j]=obj2;
                list[j+1]=obj1;
            }
        }
    }
    logmsg("===排序后的list为"+common.toJson(list))
    return list;
}

//国际海运费率匹配
common.tm_ocean_rate_mate = function ($,order_release,ignore_carrier,check_map,data_source,multi_time_flag,order_release_id_list){
    logmsg("==========tm_ocean_rate_mate========start=======");
    var port_of_source_location_name = order_release.port_of_source_location_name;  //起运港
    var port_of_source_location_id = order_release.port_of_source_location_id;  //起运港
    var port_of_dest_location_name = order_release.port_of_dest_location_name;  //目的港
    var port_of_dest_location_id = order_release.port_of_dest_location_id;  //目的港
    var equipment = order_release.equipment;  //箱型
    var sales_area = order_release.sales_area;  //销售区域
    var early_pickup_date = order_release.early_pickup_date;  //要求提货时间
    var m_etd = common.isNullOrEmpty(order_release.f_etd)?order_release.m_etd:order_release.f_etd;  //预计开船
    var carrier = order_release.carrier;  //承运商
    var inco_term = order_release.inco_term;  //贸易条款

    // 1、数据校验
    var match_flag=true
    var user_f_etd=true
    // 1.1、起运港非空、基础数据校验
    if(common.isNullOrEmpty(port_of_source_location_name)){
        //throw '起运港为空'
        match_flag=false
    }
    // 1.2、目的港非空、基础数据校验
    if(common.isNullOrEmpty(port_of_dest_location_name) && inco_term && inco_term.indexOf("F")!=0){
        //throw '目的港为空'
        match_flag=false
    }
    // 1.3、箱型非空、基础数据校验
    if(common.isNullOrEmpty(equipment)){
        //throw '箱型为空'
        match_flag=false

    }
    // 1.4、预计提货时间非空
    if(order_release.execute_bu=='CMBU' && order_release.sales_area=='NA'){
        if(common.isNullOrEmpty(order_release.early_pickup_date)){
            //throw '要求提货时间不能为空'
            match_flag=false
        }
        if(multi_time_flag){
            var null_count=$.queryService.select("tm_order_release").in("id",order_release_id_list).isNull("early_pickup_date").count()
            if(null_count>0){
                match_flag=false
            }
        }

    }else{
        if (common.isNullOrEmpty(m_etd)) {
            //throw '预计开船时间不能为空'
            match_flag=false
        }
        if(multi_time_flag){
            var null_count=$.queryService.select("tm_order_release").in("id",order_release_id_list).isNull("f_etd").count()
            if(null_count>0){
                user_f_etd=false
                null_count=$.queryService.select("tm_order_release").in("id",order_release_id_list).isNull("m_etd").count()
                if(null_count>0){
                    match_flag=false
                }
            }
        }
    }
    logmsg("===match_flag"+match_flag)
    if(match_flag){
        // 2、匹配费率
        if (ignore_carrier) {
            // 2.1、忽略承运商匹配条件
            var ocean_rate_list = $.queryService.select("tm_basic_rate_line_with_head")
                .eq("head__rate_name","国际运费(海、陆、空)")
                .eq("head__port_of_source_location_id",port_of_source_location_id) //起运港
                .eq("head__port_of_dest_location_id",port_of_dest_location_id) //目的地
                .ne("head__data_source","TMS4")
                .eq("equipment",equipment)  //箱型
                .eq("head__execute_bu",order_release.execute_bu)
                .eq("head__rate_status","1")
            if(order_release.execute_bu=='CMBU'){
                if(sales_area=='NA'){
                    if(multi_time_flag){
                        var early_time_list=$.queryService.select("tm_order_release").in("id",order_release_id_list).orderBy("early_pickup_date", "ASC").findAll("early_pickup_date")
                        var min_early_pickup_date=early_time_list[0].early_pickup_date
                        var max_early_pickup_date=early_time_list[early_time_list.length-1].early_pickup_date
                        ocean_rate_list=ocean_rate_list.le('head__effective_date',min_early_pickup_date).ge('head__expiration_date',max_early_pickup_date).findAll()
                    }else{
                        ocean_rate_list=ocean_rate_list.le('head__effective_date',early_pickup_date).ge('head__expiration_date',early_pickup_date).findAll()
                    }
                }else{
                    if(multi_time_flag){
                        if(user_f_etd){
                            var early_time_list=$.queryService.select("tm_order_release").in("id",order_release_id_list).orderBy("f_etd", "ASC").findAll("f_etd")
                            var min_f_etd=early_time_list[0].f_etd
                            var max_f_etd=early_time_list[early_time_list.length-1].f_etd
                            ocean_rate_list=ocean_rate_list.le('head__effective_date',min_f_etd).ge('head__expiration_date',max_f_etd).findAll()
                        }else{
                            var early_time_list=$.queryService.select("tm_order_release").in("id",order_release_id_list).orderBy("m_etd", "ASC").findAll("m_etd")
                            var min_m_etd=early_time_list[0].m_etd
                            var max_m_etd=early_time_list[early_time_list.length-1].m_etd
                            ocean_rate_list=ocean_rate_list.le('head__effective_date',min_m_etd).ge('head__expiration_date',max_m_etd).findAll()
                        }
                    }else{
                        ocean_rate_list=ocean_rate_list.le('head__effective_date',m_etd).ge('head__expiration_date',m_etd).findAll()
                    }
                }
            }else{
                //其他bu和支架执行一样的逻辑
                ocean_rate_list=ocean_rate_list.le('head__effective_date',m_etd).ge('head__expiration_date',m_etd)
                /*if(!common.isNullOrEmpty(order_release.ocean_rate_label)){
                    ocean_rate_list=ocean_rate_list.eq("head__rate_geo_desc",order_release.ocean_rate_label).findAll()
                }else{
                    ocean_rate_list=ocean_rate_list.findAll()
                }*/
                ocean_rate_list=ocean_rate_list.findAll()
            }
            if (ocean_rate_list.length){
                common.tm_sort_by_attribute($,ocean_rate_list,"price")
                if (ocean_rate_list.length==1){
                    order_release.ocean_rate_id=ocean_rate_list[0].head__id
                    order_release.ocean_rate_name=ocean_rate_list[0].head__rate_mark
                    order_release.ocean_rate_label=ocean_rate_list[0].head__rate_geo_desc
                    order_release.quotation_form=ocean_rate_list[0].head__quotation_form
                    if(!common.isNullOrEmpty(ocean_rate_list[0].head__carrier_id)){
                        order_release.carrier_id=ocean_rate_list[0].head__carrier_id
                        order_release.carrier=ocean_rate_list[0].head__carrier
                        common.get_other_rate($,ocean_rate_list[0],order_release)
                    }

                }
            }
            var  show_rate_list=common.get_tm_basic_rate($,ocean_rate_list)
            return show_rate_list
        }else {
            // 2.2、不忽略承运商匹配条件
            if (!common.isNullOrEmpty(carrier)) {
                // 2.2.1、承运商非空时基础数据校验
                if (!check_map.get(servprov_xid)) {
                    var locList = $.queryService.select("md_carrier_query").eq("name",carrier).findAll();
                    if (locList.length <= 0) {
                        throw '承运商['+ carrier +']不存在'
                    }else {
                        check_map.put(carrier,locList);
                    }
                }
                // 2.2.2、按承运商匹配费率
                var ocean_rate_list = $.queryService.select("tm_basic_rate_line_with_head")
                    .eq("head__rate_name","国际运费(海、陆、空)")
                    .eq("head__port_of_source_location_id",port_of_source_location_id) //起运港
                    .eq("head__port_of_dest_location_id",port_of_dest_location_id) //目的港
                    .eq("equipment",equipment)  //箱型
                    .eq("head__carrier",carrier)  //承运商
                    .eq("head__execute_bu",order_release.execute_bu)
                    .eq("head__rate_status","1")
                    .ne("head__data_source","TMS4")
                if(order_release.execute_bu=='CMBU'){
                    if(sales_area=='NA'){
                        ocean_rate_list=ocean_rate_list.le('head__effective_date',early_pickup_date).ge('head__expiration_date',early_pickup_date).findAll()
                    }else{
                        ocean_rate_list=ocean_rate_list.le('head__effective_date',m_etd).ge('head__expiration_date',m_etd).findAll()
                    }
                }else{
                    //其他bu和支架执行一样的逻辑
                    ocean_rate_list=ocean_rate_list.le('head__effective_date',m_etd).ge('head__expiration_date',m_etd).findAll()
                    if(!common.isNullOrEmpty(order_release.ocean_rate_label)){
                        ocean_rate_list=ocean_rate_list.eq("head__rate_geo_desc",order_release.ocean_rate_label).findAll()
                    }else{
                        ocean_rate_list=ocean_rate_list.findAll()
                    }
                }
                if (ocean_rate_list.length){
                    common.tm_sort_by_attribute($,ocean_rate_list,"price")
                    if (ocean_rate_list.length==1){
                        order_release.ocean_rate_id=ocean_rate_list[0].head__id
                        order_release.ocean_rate_name=ocean_rate_list[0].head__rate_mark
                        order_release.ocean_rate_label=ocean_rate_list[0].head__rate_geo_desc
                        order_release.quotation_form=ocean_rate_list[0].head__quotation_form
                        if(!common.isNullOrEmpty(ocean_rate_list[0].head__carrier_id)){
                            order_release.carrier_id=ocean_rate_list[0].head__carrier_id
                            order_release.carrier=ocean_rate_list[0].head__carrier
                            common.get_other_rate($,ocean_rate_list[0],order_release)
                        }
                    }
                }
                var  show_rate_list=common.get_tm_basic_rate($,ocean_rate_list)
                return show_rate_list
            }else {
                // 2.2.3、不按承运商匹配费率
                var ocean_rate_list = $.queryService.select("tm_basic_rate_line_with_head")
                    .eq("head__rate_name","国际运费(海、陆、空)")
                    .eq("head__port_of_source_location_id",port_of_source_location_id) //起运港
                    .eq("head__port_of_dest_location_id",port_of_dest_location_id) //目的地
                    .eq("equipment",equipment)  //箱型
                    .eq("head__execute_bu",order_release.execute_bu)
                    .eq("head__rate_status","1")
                    .ne("head__data_source","TMS4")
                if(order_release.execute_bu=='CMBU'){
                    if(sales_area=='NA'){
                        ocean_rate_list=ocean_rate_list.le('head__effective_date',early_pickup_date).ge('head__expiration_date',early_pickup_date).findAll()
                    }else{
                        ocean_rate_list=ocean_rate_list.le('head__effective_date',m_etd).ge('head__expiration_date',m_etd).findAll()
                    }
                }else{
                    //其他bu和支架执行一样的逻辑
                    ocean_rate_list=ocean_rate_list.le('head__effective_date',m_etd).ge('head__expiration_date',m_etd).findAll()
                    if(!common.isNullOrEmpty(order_release.ocean_rate_label)){
                        ocean_rate_list=ocean_rate_list.eq("head__rate_geo_desc",order_release.ocean_rate_label).findAll()
                    }else{
                        ocean_rate_list=ocean_rate_list.findAll()
                    }
                }
                if (ocean_rate_list.length){
                    common.tm_sort_by_attribute($,ocean_rate_list,"price")
                    if (ocean_rate_list.length==1){
                        order_release.ocean_rate_id=ocean_rate_list[0].head__id
                        order_release.ocean_rate_name=ocean_rate_list[0].head__rate_mark
                        order_release.ocean_rate_label=ocean_rate_list[0].head__rate_geo_desc
                        order_release.quotation_form=ocean_rate_list[0].head__quotation_form
                        if(!common.isNullOrEmpty(ocean_rate_list[0].head__carrier_id)){
                            order_release.carrier_id=ocean_rate_list[0].head__carrier_id
                            order_release.carrier=ocean_rate_list[0].head__carrier
                            common.get_other_rate($,ocean_rate_list[0],order_release)
                        }
                    }
                }
                var  show_rate_list=common.get_tm_basic_rate($,ocean_rate_list)
                return show_rate_list
            }
        }
    }else{
        return common.arrayList()
    }
    logmsg("==========tm_ocean_rate_mate========end=========");
}

//国际目的段费率匹配
common.tm_ocean_dest_rate_mate = function ($,order_release,ignore_carrier,check_map,data_source,multi_time_flag,order_release_id_list){
    logmsg("==========tm_ocean_dest_rate_mate========start=======");
    var port_of_dest_location_name = order_release.port_of_dest_location_name;  //目的港
    var port_of_dest_location_id = order_release.port_of_dest_location_id;  //目的港
    var dest_location_name = order_release.dest_location_name;  //目的地
    var dest_location_id = order_release.dest_location_id;  //目的地id
    var equipment = order_release.equipment;  //箱型
    var m_eta = order_release.m_eta;  //预计到港时间
    var carrier = order_release.carrier;  //承运商
    var inco_term = order_release.inco_term;  //贸易条款
    // 1、数据校验

    var match_flag=true
    if(common.isNullOrEmpty(port_of_dest_location_name) && inco_term && inco_term.indexOf("F")!=0){
        //throw '目的港为空'
        match_flag=false
    }
    /*if(common.isNullOrEmpty(dest_location_name)){
        throw '目的地为空'
    }*/
    // 1.3、箱型非空、基础数据校验
    if(common.isNullOrEmpty(equipment)){
        //throw '箱型为空'
        match_flag=false
    }
    // 1.4、预计提货时间非空
    if (common.isNullOrEmpty(m_eta)) {
        //throw '预计到港时间不能为空'
        match_flag=false
        if(multi_time_flag){
            var null_count=$.queryService.select("tm_order_release").in("id",order_release_id_list).isNull("m_eta").count()
            if(null_count>0){
                match_flag=false
            }
        }
    }
    if(match_flag){
        if (ignore_carrier) {
            // 2.1、忽略承运商匹配条件
            var ocean_rate_list = $.queryService.select("tm_basic_rate_line_with_head")
                .eq("head__rate_name","国际目的港费用")
                .eq("head__port_of_dest_location_id",port_of_dest_location_id) //目的港
                .eq("head__dest_location_id",dest_location_id) //目的地
                .eq("equipment",equipment)  //箱型
                .eq("head__execute_bu",order_release.execute_bu)
                .eq("head__rate_status","1")
                .ne("head__data_source","TMS4")
            if(multi_time_flag){
                var early_time_list=$.queryService.select("tm_order_release").in("id",order_release_id_list).orderBy("m_eta", "ASC").findAll("m_eta")
                var min_m_eta=early_time_list[0].m_eta
                var max_m_eta=early_time_list[early_time_list.length-1].m_eta
                ocean_rate_list=ocean_rate_list.le('head__effective_date',min_m_eta).ge('head__expiration_date',max_m_eta)
            }else{
                ocean_rate_list=ocean_rate_list.le('head__effective_date',m_eta).ge('head__expiration_date',m_eta)
            }
            if(order_release.execute_bu=='CMBU'){
                ocean_rate_list=ocean_rate_list.findAll()
            }else{
                //其他bu和支架执行一样的逻辑
                /*if(!common.isNullOrEmpty(order_release.ocean_dest_rate_label)){
                    ocean_rate_list=ocean_rate_list.eq("head__rate_geo_desc",order_release.ocean_dest_rate_label).findAll()
                }else{
                    ocean_rate_list=ocean_rate_list.findAll()
                }*/
                ocean_rate_list=ocean_rate_list.findAll()
            }
            if (ocean_rate_list.length){
                common.tm_sort_by_attribute($,ocean_rate_list,"price")
                if (ocean_rate_list.length==1){
                    order_release.ocean_dest_rate_id=ocean_rate_list[0].head__id
                    order_release.ocean_dest_rate_name=ocean_rate_list[0].head__rate_mark
                    order_release.ocean_dest_rate_label=ocean_rate_list[0].head__rate_geo_desc
                    if(!common.isNullOrEmpty(ocean_rate_list[0].head__carrier_id)){
                        order_release.abroad_carrier_id=ocean_rate_list[0].head__carrier_id
                        order_release.abroad_carrier=ocean_rate_list[0].head__carrier
                        common.get_other_rate($,ocean_rate_list[0],order_release)
                    }

                }
            }
            var  show_rate_list=common.get_tm_basic_rate($,ocean_rate_list)
            return show_rate_list
        }else {
            // 2.2、不忽略承运商匹配条件
            if (!common.isNullOrEmpty(carrier)) {
                // 2.2.1、承运商非空时基础数据校验
                if (!check_map.get(servprov_xid)) {
                    var locList = $.queryService.select("md_carrier_query").eq("name",carrier).findAll();
                    if (locList.length <= 0) {
                        throw '承运商['+ carrier +']不存在'
                    }else {
                        check_map.put(carrier,locList);
                    }
                }
                // 2.2.2、按承运商匹配费率
                var ocean_rate_list = $.queryService.select("tm_basic_rate_line_with_head")
                    .eq("head__rate_name","国际目的港费用")
                    .eq("head__port_of_dest_location_id",port_of_dest_location_id) //目的港
                    .eq("head__dest_location_id",dest_location_id) //目的地
                    .eq("equipment",equipment)  //箱型
                    .eq("head__carrier",carrier)  //承运商
                    .eq("head__execute_bu",order_release.execute_bu)
                    .eq("head__rate_status","1")
                    .ne("head__data_source","TMS4")
                    .le('head__effective_date',m_eta)  ///预计提货时间
                    .ge('head__expiration_date',m_eta)  //预计提货时间
                if(order_release.execute_bu=='CMBU'){
                    ocean_rate_list=ocean_rate_list.findAll()
                }else{
                    //其他bu和支架执行一样的逻辑
                    if(!common.isNullOrEmpty(order_release.ocean_dest_rate_label)){
                        ocean_rate_list=ocean_rate_list.eq("head__rate_geo_desc",order_release.ocean_dest_rate_label).findAll()
                    }else{
                        ocean_rate_list=ocean_rate_list.findAll()
                    }
                }
                if (ocean_rate_list.length){
                    common.tm_sort_by_attribute($,ocean_rate_list,"price")
                    if (ocean_rate_list.length==1){
                        order_release.ocean_dest_rate_id=ocean_rate_list[0].head__id
                        order_release.ocean_dest_rate_name=ocean_rate_list[0].head__rate_mark
                        order_release.ocean_dest_rate_label=ocean_rate_list[0].head__rate_geo_desc
                        if(!common.isNullOrEmpty(ocean_rate_list[0].head__carrier_id)){
                            order_release.abroad_carrier_id=ocean_rate_list[0].head__carrier_id
                            order_release.abroad_carrier=ocean_rate_list[0].head__carrier
                            common.get_other_rate($,ocean_rate_list[0],order_release)
                        }
                    }
                }
                var  show_rate_list=common.get_tm_basic_rate($,ocean_rate_list)
                return show_rate_list
            }else {
                // 2.2.3、不按承运商匹配费率
                var ocean_rate_list = $.queryService.select("tm_basic_rate_line_with_head")
                    .eq("head__rate_name","国际目的港费用")
                    .eq("head__port_of_dest_location_id",port_of_dest_location_id) //起运港
                    .eq("head__dest_location_id",dest_location_id) //目的地
                    .eq("equipment",equipment)  //箱型
                    .eq("head__execute_bu",order_release.execute_bu)
                    .eq("head__rate_status","1")
                    .ne("head__data_source","TMS4")
                    .le('head__effective_date',m_eta)  ///预计提货时间
                    .ge('head__expiration_date',m_eta)  //预计提货时间
                if(order_release.execute_bu=='CMBU'){
                    ocean_rate_list=ocean_rate_list.findAll()
                }else{
                    //其他bu和支架执行一样的逻辑
                    if(!common.isNullOrEmpty(order_release.ocean_dest_rate_label)){
                        ocean_rate_list=ocean_rate_list.eq("head__rate_geo_desc",order_release.ocean_dest_rate_label).findAll()
                    }else{
                        ocean_rate_list=ocean_rate_list.findAll()
                    }
                }
                if (ocean_rate_list.length){
                    common.tm_sort_by_attribute($,ocean_rate_list,"price")
                    if (ocean_rate_list.length==1){
                        order_release.ocean_dest_rate_id=ocean_rate_list[0].head__id
                        order_release.ocean_dest_rate_name=ocean_rate_list[0].head__rate_mark
                        order_release.ocean_dest_rate_label=ocean_rate_list[0].head__rate_geo_desc
                        if(!common.isNullOrEmpty(ocean_rate_list[0].head__carrier_id)){
                            order_release.abroad_carrier_id=ocean_rate_list[0].head__carrier_id
                            order_release.abroad_carrier=ocean_rate_list[0].head__carrier
                            common.get_other_rate($,ocean_rate_list[0],order_release)
                        }
                    }
                }
                var  show_rate_list=common.get_tm_basic_rate($,ocean_rate_list)
                return show_rate_list
            }
        }
    }else{
        return common.arrayList()
    }
    logmsg("==========tm_ocean_dest_rate_mate========end=========");
}


//国内组件订单自动筛选费率按钮
actions.tm_inland_automatically_choose_contracts = function ($, namespace, request, response) {
    var rows = request.body.selectedRows
    logmsg("====国内组件进来的数据为"+common.toJson(rows))
    //筛选国内大表格城市-城市费率
    var city_to_city_list=common.tm_city_to_city_rate_mate($,rows[0])
    logmsg("=====city_to_city_list为"+common.toJson(city_to_city_list))
    //筛选国内大表格城市-城市(直销)费率
    var city_to_city_zx_list=common.tm_city_to_city_zx_rate_mate($,rows[0])
    logmsg("=====city_to_city_zx_list"+common.toJson(city_to_city_zx_list))

    //筛选国内大表格城市-城市(分销)费率
    var city_to_city_fx_list=common.tm_city_to_city_fx_rate_mate($,rows[0])
    logmsg("=====city_to_city_fx_list"+common.toJson(city_to_city_fx_list))

    //筛选国内大表格站点-站点费率
    var city_to_city_zd_list=common.tm_city_to_city_zd_rate_mate($,rows[0])
    logmsg("=====city_to_city_zd_list"+common.toJson(city_to_city_zd_list))

    //筛选国内招标费率
    var inland_zb_list=common.tm_inland_zb_rate_mate($,rows[0])
    logmsg("=====inland_zb_list"+common.toJson(inland_zb_list))

    //筛选国内询价标费率
    var inland_xj_list=common.tm_inland_xj_rate_mate($,rows[0])
    logmsg("=====inland_xj_list"+common.toJson(inland_xj_list))

    //筛选国内单拖报价费率
    var inland_dt_list=common.tm_inland_dt_rate_mate($,rows[0])
    logmsg("=====inland_dt_list"+common.toJson(inland_dt_list))

    response.code = 'dataset_set'
    response.data = common.createDataset(
        {
            name: 'inland_city_to_city',
            value: {
                rows: city_to_city_list
            }
        },{
            name: 'city_to_city_zx_list',
            value: {
                rows: city_to_city_zx_list
            }
        },{
            name: 'city_to_city_fx_list',
            value: {
                rows: city_to_city_fx_list
            }
        },{
            name: 'city_to_city_zd_list',
            value: {
                rows: city_to_city_zd_list
            }
        },{
            name: 'inland_zb_list',
            value: {
                rows: inland_zb_list
            }
        },{
            name: 'inland_xj_list',
            value: {
                rows: inland_xj_list
            }
        },{
            name: 'inland_dt_list',
            value: {
                rows: inland_dt_list
            }
        }
    )


}
//国内大表格-城市到城市费率选择
common.tm_city_to_city_rate_mate = function ($,order_release){
    logmsg("==========tm_ocean_rate_mate========start=======");
    var source_location_city = order_release.source_location_city;  //起始地城市
    var dest_location_city = order_release.dest_location_city;  //目的地城市

    // 1、数据校验
    // 2、匹配费率
    //var attribute=common.tm_get_equipment_para_name($,order_release.equipment)
    var rate_list=$.queryService.select("tm_basic_rate_line_with_head")
        .eq("head__rate_name","国内陆运费率")
        .eq("head__rate_type","国内大表格城市-城市")
        .eq("equipment",order_release.equipment)
        .eq("head__execute_bu",order_release.execute_bu)
        .eq("head__rate_status","1")
        .eq("head__source_location_city",common.get_real_city($,source_location_city))
        .eq("head__dest_location_city",dest_location_city)
        .le("head__effective_date",order_release.early_pickup_date)
        .ge("head__expiration_date",order_release.early_pickup_date)
        .orderBy("price", "ASC")
        .findAll()
    logmsg("====查到的国内大表格费率为"+common.toJson(rate_list))
    var show_rate_list=common.get_tm_basic_rate($,rate_list)
    return show_rate_list

}
//国内大表格-城市到城市(直销)费率选择
common.tm_city_to_city_zx_rate_mate = function ($,order_release){
    logmsg("==========tm_ocean_rate_mate========start=======");
    var source_location_city = order_release.source_location_city;  //起始地城市
    var dest_location_city = order_release.dest_location_city;  //目的地城市
    // 1、数据校验
    // 2、匹配费率
    //var attribute=common.tm_get_equipment_para_name($,order_release.equipment)
    var rate_list=$.queryService.select("tm_basic_rate_line_with_head")
        .eq("head__rate_name","国内陆运费率")
        .eq("head__rate_type","国内大表格城市-城市")
        .eq("equipment",order_release.equipment)
        .eq("head__execute_bu",order_release.execute_bu)
        .eq("head__rate_status","1")
        .eq("head__source_location_city",common.get_real_city($,source_location_city))
        .eq("head__dest_location_city",dest_location_city)
        .eq("head__channel",'直销')
        .le("head__effective_date",order_release.early_pickup_date)
        .ge("head__expiration_date",order_release.early_pickup_date)
        .orderBy("price", "ASC")
        .findAll()
    logmsg("====查到的国内大表格直销费率为"+common.toJson(rate_list))
    var show_rate_list=common.get_tm_basic_rate($,rate_list)
    return show_rate_list

}
//国内大表格-城市到城市(分销)费率选择
common.tm_city_to_city_fx_rate_mate = function ($,order_release){
    logmsg("==========tm_ocean_rate_mate========start=======");
    var source_location_city = order_release.source_location_city;  //起始地城市
    var dest_location_city = order_release.dest_location_city;  //目的地城市
    // 1、数据校验
    // 2、匹配费率
    //var attribute=common.tm_get_equipment_para_name($,order_release.equipment)
    var rate_list=$.queryService.select("tm_basic_rate_line_with_head")
        .eq("head__rate_name","国内陆运费率")
        .eq("head__rate_type","国内大表格城市-城市")
        .eq("equipment",order_release.equipment)
        .eq("head__execute_bu",order_release.execute_bu)
        .eq("head__rate_status","1")
        .eq("head__source_location_city",common.get_real_city($,source_location_city))
        .eq("head__dest_location_city",dest_location_city)
        .eq("head__channel",'分销')
        .le("head__effective_date",order_release.early_pickup_date)
        .ge("head__expiration_date",order_release.early_pickup_date)
        .orderBy("price", "ASC")
        .findAll()
    logmsg("====查到的国内大表格分销费率为"+common.toJson(rate_list))
    var show_rate_list=common.get_tm_basic_rate($,rate_list)
    return show_rate_list

}
//国内大表格-站点到站点费率选择
common.tm_city_to_city_zd_rate_mate = function ($,order_release){
    logmsg("==========tm_ocean_rate_mate========start=======");
    //匹配费率
    //var attribute=common.tm_get_equipment_para_name($,order_release.equipment)
    var rate_list=$.queryService.select("tm_basic_rate_line_with_head")
        .eq("head__rate_name","国内陆运费率")
        .eq("head__rate_type","国内大表格点-点")
        .eq("equipment",order_release.equipment)
        .eq("head__execute_bu",order_release.execute_bu)
        .eq("head__rate_status","1")
        .eq("head__source_location_name",order_release.source_location_name)
        .eq("head__dest_location_name",order_release.dest_location_name)
        .le("head__effective_date",order_release.early_pickup_date)
        .ge("head__expiration_date",order_release.early_pickup_date)
        .orderBy("price", "ASC")
        .findAll()
    logmsg("====查到的国内大表格-站点到站点费率为"+common.toJson(rate_list))
    var show_rate_list=common.get_tm_basic_rate($,rate_list)
    return show_rate_list

}
//国内招标费率选择
common.tm_inland_zb_rate_mate = function ($,order_release){
    logmsg("==========tm_inland_zb_rate_mate========start=======");
    //匹配费率
    //var attribute=common.tm_get_equipment_para_name($,order_release.equipment)
    var rate_list=$.queryService.select("tm_basic_rate_line_with_head")
        .eq("head__quotation_form","1")
        .eq("equipment",order_release.equipment)
        .eq("head__execute_bu",order_release.execute_bu)
        .eq("head__rate_status","1")
        .eq("head__source_location_name",order_release.source_location_name)
        .eq("head__dest_location_name",order_release.dest_location_name)
        .le("head__effective_date",order_release.early_pickup_date)
        .ge("head__expiration_date",order_release.early_pickup_date)
        .orderBy("price", "ASC")
        .findAll()
    logmsg("====查到的国内招标费率为"+common.toJson(rate_list))
    var show_rate_list=common.get_tm_basic_rate($,rate_list)
    return show_rate_list

}
//国内询价费率选择
common.tm_inland_xj_rate_mate = function ($,order_release){
    logmsg("==========tm_inland_xj_rate_mate========start=======");
    //匹配费率
    //var attribute=common.tm_get_equipment_para_name($,order_release.equipment)
    var rate_list=$.queryService.select("tm_basic_rate_line_with_head")
        .eq("head__quotation_form","2")
        .eq("equipment",order_release.equipment)
        .eq("head__execute_bu",order_release.execute_bu)
        .eq("head__rate_status","1")
        .eq("head__source_location_name",order_release.source_location_name)
        .eq("head__dest_location_name",order_release.dest_location_name)
        .le("head__effective_date",order_release.early_pickup_date)
        .ge("head__expiration_date",order_release.early_pickup_date)
        .orderBy("price", "ASC")
        .findAll()
    logmsg("====查到的国内询价费率为"+common.toJson(rate_list))
    var show_rate_list=common.get_tm_basic_rate($,rate_list)
    return show_rate_list

}
//国内单拖报价费率选择
common.tm_inland_dt_rate_mate = function ($,order_release){
    logmsg("==========tm_inland_dt_rate_mate========start=======");
    //匹配费率
    //var attribute=common.tm_get_equipment_para_name($,order_release.equipment)
    var rate_list=$.queryService.select("tm_basic_rate_line_with_head")
        .in("head__quotation_form","1,2")
        .eq("equipment",order_release.equipment)
        .in("head__equipment","公路按托,公水按托,公铁按托")
        .eq("head__execute_bu",order_release.execute_bu)
        .eq("head__rate_status","1")
        .le("head__effective_date",order_release.early_pickup_date)
        .ge("head__expiration_date",order_release.early_pickup_date)
        .orderBy("price", "ASC")
        .findAll()
    logmsg("====查到的国内单拖报价费率为"+common.toJson(rate_list))
    var result_list=common.arrayList()
    if(rate_list.size()>0){
        rate_list.forEach(function (rate){
            if((rate.head__source_location_name==order_release.source_location_name || rate.head__source_location_city==order_release.source_location_city) && (rate.head__dest_location_name==order_release.dest_location_name || rate.head__dest_location_city==order_release.dest_location_city)){
                result_list.add(rate)
            }
        })
    }
    logmsg("====最终的国内单拖报价费率为"+common.toJson(result_list))
    var show_rate_list=common.get_tm_basic_rate($,result_list)
    return show_rate_list

}
//国内组件大表格-城市到城市选定合同
actions.tm_inland_city_to_city_choose_contract = function ($, namespace, request, response) {

    var query=request.body.aux.query
    var source_location_city=request.body.aux.source_location_city
    var dest_location_city=request.body.aux.dest_location_city
    var equipment=request.body.aux.equipment
    var early_pickup_date=request.body.aux.early_pickup_date
    var channel=request.body.aux.channel
    var rows = request.body.selectedRows
    var order_release_id_list=common.arrayList()
    for (var key in query) {
        if (key=='id'){
            order_release_id_list.add(query[key])
        }else{
            order_release_id_list.add(key)
        }
    }
    logmsg("======early_pickup_date为"+new Date(early_pickup_date).getTime())
    logmsg("======生效期的时间戳为"+new Date(rows[0].effective_date).getTime())
    logmsg("======勾选费率为"+common.toJson(rows))
    var attribute=common.tm_get_equipment_para_name($,equipment)
    if (rows.size()!=1){
        throw '请勾选一条费率进行选择!'
    }else{
        if (rows[0].source_location_city!=source_location_city){
            throw '始发地城市不匹配,不能选择此费率'
        }else if(rows[0].dest_location_city!=dest_location_city){
            throw '目的地城市不匹配,不能选择此费率'
        }else if(rows[0][attribute]<=0){
            throw '车型费用小于0,请检查'
        }else if(new Date(rows[0].effective_date).getTime() > new Date(early_pickup_date).getTime() || new Date(rows[0].expiration_date).getTime() < new Date(early_pickup_date).getTime()){
            throw '预计提货时间不在费率有效期内,不能选择此费率'
        }
        if(!common.isNullOrEmpty(channel) && rows[0].channel!=channel){
            throw '销售类型不匹配,不能选择此费率'
        }

    }
    //更新此费率
    if(common.isNullOrEmpty(rows[0].carrier)){
        $.queryService.createUpdate("tm_order_release").in("id", order_release_id_list)
            .set("land_rate_id", rows[0].id)//国内陆运费率
            .set("land_rate_name", rows[0].rate_mark)
            .set("land_rate_label", rows[0].rate_geo_desc)
            .update()
    }else{
        $.queryService.createUpdate("tm_order_release").in("id", order_release_id_list)
            .set("land_rate_id", rows[0].id)//国内陆运费率
            .set("land_rate_name", rows[0].rate_mark)
            .set("land_rate_label", rows[0].rate_geo_desc)
            .set("carrier", rows[0].carrier)
            .set("carrier_id", rows[0].carrier_id)
            .update()
    }

    response.message="选中成功"
}

//国内组件大表格-站点到站点选定合同
actions.tm_inland_stop_to_stop_choose_contract = function ($, namespace, request, response) {

    var query=request.body.aux.query
    var source_location_name=request.body.aux.source_location_name
    var dest_location_name=request.body.aux.dest_location_name
    var equipment=request.body.aux.equipment
    var early_pickup_date=request.body.aux.early_pickup_date
    var rows = request.body.selectedRows
    var order_release_id_list=common.arrayList()
    for (var key in query) {
        if (key=='id'){
            order_release_id_list.add(query[key])
        }else{
            order_release_id_list.add(key)
        }
    }
    logmsg("======early_pickup_date为"+new Date(early_pickup_date).getTime())
    logmsg("======生效期的时间戳为"+new Date(rows[0].effective_date).getTime())
    logmsg("======勾选费率为"+common.toJson(rows))
    var attribute=common.tm_get_equipment_para_name($,equipment)
    if (rows.size()!=1){
        throw '请勾选一条费率进行选择!'
    }else{
        if (rows[0].source_location_name!=source_location_name){
            throw '始发地不匹配,不能选择此费率'
        }else if(rows[0].dest_location_name!=dest_location_name){
            throw '目的地不匹配,不能选择此费率'
        }else if(rows[0][attribute]<=0){
            throw '车型费用小于0,请检查'
        }else if(new Date(rows[0].effective_date).getTime() > new Date(early_pickup_date).getTime() || new Date(rows[0].expiration_date).getTime() < new Date(early_pickup_date).getTime()){
            throw '预计提货时间不在费率有效期内,不能选择此费率'
        }

    }
    if(common.isNullOrEmpty(rows[0].carrier)){
        //更新此费率
        $.queryService.createUpdate("tm_order_release").in("id", order_release_id_list)
            .set("land_rate_id", rows[0].id)//国内陆运费率
            .set("land_rate_name", rows[0].rate_mark)
            .set("land_rate_label", rows[0].rate_geo_desc)
            .update()
    }else{
        //更新此费率
        $.queryService.createUpdate("tm_order_release").in("id", order_release_id_list)
            .set("land_rate_id", rows[0].id)//国内陆运费率
            .set("land_rate_name", rows[0].rate_mark)
            .set("land_rate_label", rows[0].rate_geo_desc)
            .set("carrier", rows[0].carrier)
            .set("carrier_id", rows[0].carrier_id)
            .update()
    }


    response.message="选中成功"
}

//国内招标费率选定合同
actions.tm_inland_zb_xj_choose_contract = function ($, namespace, request, response) {

    var query=request.body.aux.query
    var source_location_name=request.body.aux.source_location_name
    var dest_location_name=request.body.aux.dest_location_name
    var equipment=request.body.aux.equipment
    var early_pickup_date=request.body.aux.early_pickup_date
    var rows = request.body.selectedRows
    var order_release_id_list=common.arrayList()
    for (var key in query) {
        if (key=='id'){
            order_release_id_list.add(query[key])
        }else{
            order_release_id_list.add(key)
        }
    }
    logmsg("======early_pickup_date为"+new Date(early_pickup_date).getTime())
    logmsg("======生效期的时间戳为"+new Date(rows[0].effective_date).getTime())
    logmsg("======勾选费率为"+common.toJson(rows))
    var attribute=common.tm_get_equipment_para_name($,equipment)
    if (rows.size()!=1){
        throw '请勾选一条费率进行选择!'
    }else{
        if (rows[0].source_location_name!=source_location_name){
            throw '始发地不匹配,不能选择此费率'
        }else if(rows[0].dest_location_name!=dest_location_name){
            throw '目的地不匹配,不能选择此费率'
        }else if(rows[0][attribute]<=0){
            throw '车型费用小于0,请检查'
        }else if(new Date(rows[0].effective_date).getTime() > new Date(early_pickup_date).getTime() || new Date(rows[0].expiration_date).getTime() < new Date(early_pickup_date).getTime()){
            throw '预计提货时间不在费率有效期内,不能选择此费率'
        }

    }
    if(common.isNullOrEmpty(rows[0].carrier)){
        //更新此费率
        $.queryService.createUpdate("tm_order_release").in("id", order_release_id_list)
            .set("land_rate_id", rows[0].id)//国内陆运费率
            .set("land_rate_name", rows[0].rate_mark)
            .set("land_rate_label", rows[0].rate_geo_desc)
            .update()
    }else{
        //更新此费率
        $.queryService.createUpdate("tm_order_release").in("id", order_release_id_list)
            .set("land_rate_id", rows[0].id)//国内陆运费率
            .set("land_rate_name", rows[0].rate_mark)
            .set("land_rate_label", rows[0].rate_geo_desc)
            .set("carrier", rows[0].carrier)
            .set("carrier_id", rows[0].carrier_id)
            .update()
    }
    response.message="选中成功"
}


//国内单拖报价费率选定合同
actions.tm_inland_dt_choose_contract = function ($, namespace, request, response) {

    var query=request.body.aux.query
    var source_location_name=request.body.aux.source_location_name
    var source_location_city=request.body.aux.source_location_city
    var dest_location_name=request.body.aux.dest_location_name
    var dest_location_city=request.body.aux.dest_location_city
    var equipment=request.body.aux.equipment
    var early_pickup_date=request.body.aux.early_pickup_date
    var rows = request.body.selectedRows
    var order_release_id_list=common.arrayList()
    for (var key in query) {
        if (key=='id'){
            order_release_id_list.add(query[key])
        }else{
            order_release_id_list.add(key)
        }
    }
    logmsg("======early_pickup_date为"+new Date(early_pickup_date).getTime())
    logmsg("======生效期的时间戳为"+new Date(rows[0].effective_date).getTime())
    logmsg("======勾选费率为"+common.toJson(rows))
    var attribute=common.tm_get_equipment_para_name($,equipment)
    if (rows.size()!=1){
        throw '请勾选一条费率进行选择!'
    }else{
        if(rows[0][attribute]<=0){
            throw '车型费用小于0,请检查'
        }else if(new Date(rows[0].effective_date).getTime() > new Date(early_pickup_date).getTime() || new Date(rows[0].expiration_date).getTime() < new Date(early_pickup_date).getTime()){
            throw '预计提货时间不在费率有效期内,不能选择此费率'
        }else if(!(rows[0].source_location_name==source_location_name || rows[0].source_location_city==source_location_city) && (rows[0].dest_location_name==dest_location_name || rows[0].dest_location_city==dest_location_city)){
            throw '始发地及城市或目的地及城市不匹配,不能选择此费率'
        }

    }
    if(common.isNullOrEmpty(rows[0].carrier)){
        //更新此费率
        $.queryService.createUpdate("tm_order_release").in("id", order_release_id_list)
            .set("land_rate_id", rows[0].id)//国内陆运费率
            .set("land_rate_name", rows[0].rate_mark)
            .set("land_rate_label", rows[0].rate_geo_desc)
            .update()
    }else{
        //更新此费率
        $.queryService.createUpdate("tm_order_release").in("id", order_release_id_list)
            .set("land_rate_id", rows[0].id)//国内陆运费率
            .set("land_rate_name", rows[0].rate_mark)
            .set("land_rate_label", rows[0].rate_geo_desc)
            .set("carrier", rows[0].carrier)
            .set("carrier_id", rows[0].carrier_id)
            .update()
    }
    response.message="选中成功"
}
//获取其他费率类型
common.get_other_rate=function ($,current_basic_rate,order_release){
   if(current_basic_rate.head__rate_name='国际拖车费率'){
       //国际拖车查询
       var local_rate_list=$.queryService.select("tm_local_charge_basic_rate_query")
           .eq("rate_geo_desc",current_basic_rate.head__rate_geo_desc)
           .eq("carrier_id",current_basic_rate.head__carrier_id)
           .eq("execute_bu",current_basic_rate.head__execute_bu)
           .le("effective_date",order_release.m_etd)
           .ge("expiration_date",order_release.m_etd)
           .findAll()
       if(local_rate_list.size()>0){
           order_release.local_charge_rate_id=local_rate_list[0].id
           order_release.local_charge_rate_name=local_rate_list[0].rate_mark
           order_release.local_charge_rate_label=local_rate_list[0].rate_geo_desc
       }
       var ocean_rate_list=$.queryService.select("tm_ocean_rate_query")
           .eq("rate_geo_desc",current_basic_rate.head__rate_geo_desc)
           .eq("carrier_id",current_basic_rate.head__carrier_id)
           .eq("execute_bu",current_basic_rate.head__execute_bu)
           .le("effective_date",order_release.m_etd)
           .ge("expiration_date",order_release.m_etd)
           .findAll()
       if(ocean_rate_list.size()>0){
           order_release.ocean_rate_id=ocean_rate_list[0].id
           order_release.ocean_rate_name=ocean_rate_list[0].rate_mark
           order_release.ocean_rate_label=ocean_rate_list[0].rate_geo_desc
           order_release.quotation_form=ocean_rate_list[0].quotation_form
           order_release.carrier=ocean_rate_list[0].carrier
           order_release.carrier_id=ocean_rate_list[0].carrier_id
       }
       var ocean_dest_rate_list=$.queryService.select("tm_ocean_dest_rate_query")
           .eq("rate_geo_desc",current_basic_rate.head__rate_geo_desc)
           .eq("carrier_id",current_basic_rate.head__carrier_id)
           .eq("execute_bu",current_basic_rate.head__execute_bu)
           .le("effective_date",order_release.m_eta)
           .ge("expiration_date",order_release.m_eta)
           .findAll()
       if(ocean_dest_rate_list.size()>0){
           order_release.ocean_dest_rate_id=ocean_dest_rate_list[0].id
           order_release.ocean_dest_rate_name=ocean_dest_rate_list[0].rate_mark
           order_release.ocean_dest_rate_label=ocean_dest_rate_list[0].rate_geo_desc
           order_release.abroad_carrier=ocean_dest_rate_list[0].carrier
           order_release.abroad_carrier_id=ocean_dest_rate_list[0].carrier_id
       }
   }else if(current_basic_rate.head__rate_name='国际运费(海、陆、空)'){
       var tralier_rate_list=$.queryService.select("tm_tralier_basic_rate_query")
           .eq("rate_geo_desc",current_basic_rate.head__rate_geo_desc)
           .eq("carrier_id",current_basic_rate.head__carrier_id)
           .eq("execute_bu",current_basic_rate.head__execute_bu)
           .le("effective_date",order_release.early_pickup_date)
           .ge("expiration_date",order_release.early_pickup_date)
           .findAll()
       if(tralier_rate_list.size()>0){
           order_release.trailer_rate_id=tralier_rate_list[0].id
           order_release.trailer_rate_name=tralier_rate_list[0].rate_mark
           order_release.trailer_rate_label=tralier_rate_list[0].rate_geo_desc
           order_release.tc_carrier=tralier_rate_list[0].carrier
           order_release.tc_carrier_id=tralier_rate_list[0].carrier_id
       }
       var local_rate_list=$.queryService.select("tm_local_charge_basic_rate_query")
           .eq("rate_geo_desc",current_basic_rate.head__rate_geo_desc)
           .eq("carrier_id",current_basic_rate.head__carrier_id)
           .eq("execute_bu",current_basic_rate.head__execute_bu)
           .le("effective_date",order_release.m_etd)
           .ge("expiration_date",order_release.m_etd)
           .findAll()
       if(local_rate_list.size()>0){
           order_release.local_charge_rate_id=local_rate_list[0].id
           order_release.local_charge_rate_name=local_rate_list[0].rate_mark
           order_release.local_charge_rate_label=local_rate_list[0].rate_geo_desc
       }
       var ocean_dest_rate_list=$.queryService.select("tm_ocean_dest_rate_query")
           .eq("rate_geo_desc",current_basic_rate.head__rate_geo_desc)
           .eq("carrier_id",current_basic_rate.head__carrier_id)
           .eq("execute_bu",current_basic_rate.head__execute_bu)
           .le("effective_date",order_release.m_eta)
           .ge("expiration_date",order_release.m_eta)
           .findAll()
       if(ocean_dest_rate_list.size()>0){
           order_release.ocean_dest_rate_id=ocean_dest_rate_list[0].id
           order_release.ocean_dest_rate_name=ocean_dest_rate_list[0].rate_mark
           order_release.ocean_dest_rate_label=ocean_dest_rate_list[0].rate_geo_desc
           order_release.abroad_carrier=ocean_dest_rate_list[0].carrier
           order_release.abroad_carrier_id=ocean_dest_rate_list[0].carrier_id
       }
   }else if(current_basic_rate.head__rate_name='国际目的港费用'){
       var tralier_rate_list=$.queryService.select("tm_tralier_basic_rate_query")
           .eq("rate_geo_desc",current_basic_rate.head__rate_geo_desc)
           .eq("carrier_id",current_basic_rate.head__carrier_id)
           .eq("execute_bu",current_basic_rate.head__execute_bu)
           .le("effective_date",order_release.early_pickup_date)
           .ge("expiration_date",order_release.early_pickup_date)
           .findAll()
       if(tralier_rate_list.size()>0){
           order_release.trailer_rate_id=tralier_rate_list[0].id
           order_release.trailer_rate_name=tralier_rate_list[0].rate_mark
           order_release.trailer_rate_label=tralier_rate_list[0].rate_geo_desc
           order_release.tc_carrier=tralier_rate_list[0].carrier
           order_release.tc_carrier_id=tralier_rate_list[0].carrier_id
       }
       var local_rate_list=$.queryService.select("tm_local_charge_basic_rate_query")
           .eq("rate_geo_desc",current_basic_rate.head__rate_geo_desc)
           .eq("carrier_id",current_basic_rate.head__carrier_id)
           .eq("execute_bu",current_basic_rate.head__execute_bu)
           .le("effective_date",order_release.m_etd)
           .ge("expiration_date",order_release.m_etd)
           .findAll()
       if(local_rate_list.size()>0){
           order_release.local_charge_rate_id=local_rate_list[0].id
           order_release.local_charge_rate_name=local_rate_list[0].rate_mark
           order_release.local_charge_rate_label=local_rate_list[0].rate_geo_desc
       }
       var ocean_rate_list=$.queryService.select("tm_ocean_rate_query")
           .eq("rate_geo_desc",current_basic_rate.head__rate_geo_desc)
           .eq("carrier_id",current_basic_rate.head__carrier_id)
           .eq("execute_bu",current_basic_rate.head__execute_bu)
           .le("effective_date",order_release.m_etd)
           .ge("expiration_date",order_release.m_etd)
           .findAll()
       if(ocean_rate_list.size()>0){
           order_release.ocean_rate_id=ocean_rate_list[0].id
           order_release.ocean_rate_name=ocean_rate_list[0].rate_mark
           order_release.ocean_rate_label=ocean_rate_list[0].rate_geo_desc
           order_release.quotation_form=ocean_rate_list[0].quotation_form
           order_release.carrier=ocean_rate_list[0].carrier
           order_release.carrier_id=ocean_rate_list[0].carrier_id
       }
   }


}
//更新其他费率类型
common.set_other_rate=function ($,current_basic_rate,order_release_id_list){
    var or_list=$.queryService.select("tm_order_release").in("id",order_release_id_list).findAll("early_pickup_date","m_etd","m_eta")
    var order_release=or_list[0]
    if(current_basic_rate.rate_name=='国际拖车费率'){
        //国际拖车查询
        var local_rate_list=$.queryService.select("tm_local_charge_basic_rate_query")
            .eq("rate_geo_desc",current_basic_rate.rate_geo_desc)
            .eq("carrier_id",current_basic_rate.carrier_id)
            .eq("execute_bu",current_basic_rate.execute_bu)
            .le("effective_date",order_release.m_etd)
            .ge("expiration_date",order_release.m_etd)
            .findAll()
        if(local_rate_list.size()>0){
            $.queryService.createUpdate("tm_order_release").in("id", order_release_id_list)
                .set("local_charge_rate_id", local_rate_list[0].id)//海国际拖车费率
                .set("local_charge_rate_name", local_rate_list[0].rate_mark)//海国际拖车费率
                .set("local_charge_rate_label", local_rate_list[0].rate_geo_desc)//海国际拖车费率标号
                .update()
        }
        var ocean_rate_list=$.queryService.select("tm_ocean_rate_query")
            .eq("rate_geo_desc",current_basic_rate.rate_geo_desc)
            .eq("carrier_id",current_basic_rate.carrier_id)
            .eq("execute_bu",current_basic_rate.execute_bu)
            .le("effective_date",order_release.m_etd)
            .ge("expiration_date",order_release.m_etd)
            .findAll()
        if(ocean_rate_list.size()>0){
            $.queryService.createUpdate("tm_order_release").in("id", order_release_id_list)
                .set("ocean_rate_id", ocean_rate_list[0].id)
                .set("ocean_rate_name", ocean_rate_list[0].rate_mark)
                .set("ocean_rate_label", ocean_rate_list[0].rate_geo_desc)
                .set("quotation_form", ocean_rate_list[0].quotation_form)
                .set("carrier", ocean_rate_list[0].carrier)
                .set("carrier_id", ocean_rate_list[0].carrier_id)
                .update()
        }
        var ocean_dest_rate_list=$.queryService.select("tm_ocean_dest_rate_query")
            .eq("rate_geo_desc",current_basic_rate.rate_geo_desc)
            .eq("carrier_id",current_basic_rate.carrier_id)
            .eq("execute_bu",current_basic_rate.execute_bu)
            .le("effective_date",order_release.m_eta)
            .ge("expiration_date",order_release.m_eta)
            .findAll()
        if(ocean_dest_rate_list.size()>0){
            $.queryService.createUpdate("tm_order_release").in("id", order_release_id_list)
                .set("ocean_dest_rate_id", ocean_dest_rate_list[0].id)
                .set("ocean_dest_rate_name", ocean_dest_rate_list[0].rate_mark)
                .set("ocean_dest_rate_label", ocean_dest_rate_list[0].rate_geo_desc)
                .set("abroad_carrier", ocean_dest_rate_list[0].carrier)
                .set("abroad_carrier_id", ocean_dest_rate_list[0].carrier_id)
                .update()
        }
    }else if(current_basic_rate.rate_name=='国际运费(海、陆、空)'){
        var tralier_rate_list=$.queryService.select("tm_tralier_basic_rate_query")
            .eq("rate_geo_desc",current_basic_rate.rate_geo_desc)
            .eq("carrier_id",current_basic_rate.carrier_id)
            .eq("execute_bu",current_basic_rate.execute_bu)
            .le("effective_date",order_release.early_pickup_date)
            .ge("expiration_date",order_release.early_pickup_date)
            .findAll()
        if(tralier_rate_list.size()>0){
            $.queryService.createUpdate("tm_order_release").in("id", order_release_id_list)
                .set("trailer_rate_id", tralier_rate_list[0].id)
                .set("trailer_rate_name", tralier_rate_list[0].rate_mark)
                .set("trailer_rate_label", tralier_rate_list[0].rate_geo_desc)
                .set("tc_carrier", tralier_rate_list[0].carrier)
                .set("tc_carrier_id", tralier_rate_list[0].carrier_id)
                .update()
        }
        var local_rate_list=$.queryService.select("tm_local_charge_basic_rate_query")
            .eq("rate_geo_desc",current_basic_rate.rate_geo_desc)
            .eq("carrier_id",current_basic_rate.carrier_id)
            .eq("execute_bu",current_basic_rate.execute_bu)
            .le("effective_date",order_release.m_etd)
            .ge("expiration_date",order_release.m_etd)
            .findAll()
        if(local_rate_list.size()>0){
            $.queryService.createUpdate("tm_order_release").in("id", order_release_id_list)
                .set("local_charge_rate_id", local_rate_list[0].id)//海国际拖车费率
                .set("local_charge_rate_name", local_rate_list[0].rate_mark)//海国际拖车费率
                .set("local_charge_rate_label", local_rate_list[0].rate_geo_desc)//海国际拖车费率标号
                .update()
        }
        var ocean_dest_rate_list=$.queryService.select("tm_ocean_dest_rate_query")
            .eq("rate_geo_desc",current_basic_rate.rate_geo_desc)
            .eq("carrier_id",current_basic_rate.carrier_id)
            .eq("execute_bu",current_basic_rate.execute_bu)
            .le("effective_date",order_release.m_eta)
            .ge("expiration_date",order_release.m_eta)
            .findAll()
        if(ocean_dest_rate_list.size()>0){
            $.queryService.createUpdate("tm_order_release").in("id", order_release_id_list)
                .set("ocean_dest_rate_id", ocean_dest_rate_list[0].id)
                .set("ocean_dest_rate_name", ocean_dest_rate_list[0].rate_mark)
                .set("ocean_dest_rate_label", ocean_dest_rate_list[0].rate_geo_desc)
                .set("abroad_carrier", ocean_dest_rate_list[0].carrier)
                .set("abroad_carrier_id", ocean_dest_rate_list[0].carrier_id)
                .update()
        }
    }else if(current_basic_rate.rate_name=='国际目的港费用'){
        var tralier_rate_list=$.queryService.select("tm_tralier_basic_rate_query")
            .eq("rate_geo_desc",current_basic_rate.rate_geo_desc)
            .eq("carrier_id",current_basic_rate.carrier_id)
            .eq("execute_bu",current_basic_rate.execute_bu)
            .le("effective_date",order_release.early_pickup_date)
            .ge("expiration_date",order_release.early_pickup_date)
            .findAll()
        if(tralier_rate_list.size()>0){
            $.queryService.createUpdate("tm_order_release").in("id", order_release_id_list)
                .set("trailer_rate_id", tralier_rate_list[0].id)
                .set("trailer_rate_name", tralier_rate_list[0].rate_mark)
                .set("trailer_rate_label", tralier_rate_list[0].rate_geo_desc)
                .set("tc_carrier", tralier_rate_list[0].carrier)
                .set("tc_carrier_id", tralier_rate_list[0].carrier_id)
                .update()
        }
        var local_rate_list=$.queryService.select("tm_local_charge_basic_rate_query")
            .eq("rate_geo_desc",current_basic_rate.rate_geo_desc)
            .eq("carrier_id",current_basic_rate.carrier_id)
            .eq("execute_bu",current_basic_rate.execute_bu)
            .le("effective_date",order_release.m_etd)
            .ge("expiration_date",order_release.m_etd)
            .findAll()
        if(local_rate_list.size()>0){
            $.queryService.createUpdate("tm_order_release").in("id", order_release_id_list)
                .set("local_charge_rate_id", local_rate_list[0].id)//海国际拖车费率
                .set("local_charge_rate_name", local_rate_list[0].rate_mark)//海国际拖车费率
                .set("local_charge_rate_label", local_rate_list[0].rate_geo_desc)//海国际拖车费率标号
                .update()
        }
        var ocean_rate_list=$.queryService.select("tm_ocean_rate_query")
            .eq("rate_geo_desc",current_basic_rate.rate_geo_desc)
            .eq("carrier_id",current_basic_rate.carrier_id)
            .eq("execute_bu",current_basic_rate.execute_bu)
            .le("effective_date",order_release.m_etd)
            .ge("expiration_date",order_release.m_etd)
            .findAll()
        if(ocean_rate_list.size()>0){
            $.queryService.createUpdate("tm_order_release").in("id", order_release_id_list)
                .set("ocean_rate_id", ocean_rate_list[0].id)
                .set("ocean_rate_name", ocean_rate_list[0].rate_mark)
                .set("ocean_rate_label", ocean_rate_list[0].rate_geo_desc)
                .set("quotation_form", ocean_rate_list[0].quotation_form)
                .set("carrier", ocean_rate_list[0].carrier)
                .set("carrier_id", ocean_rate_list[0].carrier_id)
                .update()
        }
    }


}
//根据明细的费率表查询费率头数据
common.get_tm_basic_rate=function ($,rate_list){
    var show_rate_list=common.arrayList()
    if(rate_list.length>0){
        var rate_id_list=common.arrayList()
        rate_list.forEach(function (item){
            rate_id_list.add(item.head__id)
        })
        show_rate_list=$.queryService.select("tm_basic_rate_query").in("id",rate_id_list).orderBy("carrier","ASC").findAll()
    }
    return show_rate_list
}
/*获取所属城市*/
common.get_real_city=function ($,city){
   var city_list= $.queryService.select("md_division_query").eq("division_type","district").eq("name",city).findAll("city")
   return city_list.size()>0?city_list[0].city:city
}
//国内订单自动筛选费率按钮
actions.tm_inland_automatically_choose_contracts_line = function ($, namespace, request, response) {
    var rows = request.body.selectedRows
    logmsg("====国内组件进来的数据为"+common.toJson(rows))
    var query = request.body.aux.query
    logmsg("====订单id的值为"+common.toJson(query))
    var order_release_id_list=common.arrayList()
    for (var key in query) {
        if (key=='id'){
            if(!common.isNullOrEmpty(query[key])){
                order_release_id_list.add(query[key])
            }
        }else{
            if(!common.isNullOrEmpty(key)){
                order_release_id_list.add(key)
            }
        }
    }
    logmsg("====订单id3的值为"+order_release_id_list)
    var min_early_pickup_date=null
    var max_early_pickup_date=null
    if(order_release_id_list.size()>0){
        //多个订单,需要查出最大和最小的要求提货时间
        var early_time_list=$.queryService.select("tm_order_release").in("id",order_release_id_list).orderBy("early_pickup_date", "ASC").findAll("early_pickup_date")
        min_early_pickup_date=early_time_list[0].early_pickup_date
        max_early_pickup_date=early_time_list[early_time_list.length-1].early_pickup_date
    }
    logmsg("====最小的要求提货时间为"+common.toJson(min_early_pickup_date))
    logmsg("====最大的要求提货时间为"+common.toJson(max_early_pickup_date))
    var multi_time_flag=false
    if(!common.isNullOrEmpty(min_early_pickup_date) && !common.isNullOrEmpty(max_early_pickup_date)){
        multi_time_flag=true
    }
    logmsg("====multi_time_flag"+multi_time_flag)
    //筛选国内大表格城市-城市费率
    var city_to_city_list=common.tm_city_to_city_rate_mate_line($,rows[0],multi_time_flag,min_early_pickup_date,max_early_pickup_date)
    logmsg("=====city_to_city_list为"+common.toJson(city_to_city_list))
    //筛选国内大表格城市-城市(直销)费率
    var city_to_city_zx_list=common.tm_city_to_city_zx_rate_mate_line($,rows[0],multi_time_flag,min_early_pickup_date,max_early_pickup_date)
    logmsg("=====city_to_city_zx_list"+common.toJson(city_to_city_zx_list))

    //筛选国内大表格城市-城市(分销)费率
    var city_to_city_fx_list=common.tm_city_to_city_fx_rate_mate_line($,rows[0],multi_time_flag,min_early_pickup_date,max_early_pickup_date)
    logmsg("=====city_to_city_fx_list"+common.toJson(city_to_city_fx_list))

    //筛选国内大表格站点-站点费率
    var city_to_city_zd_list=common.tm_city_to_city_zd_rate_mate_line($,rows[0],multi_time_flag,min_early_pickup_date,max_early_pickup_date)
    logmsg("=====city_to_city_zd_list"+common.toJson(city_to_city_zd_list))

    //筛选国内招标费率
    var inland_zb_list=common.tm_inland_zb_rate_mate_line($,rows[0],multi_time_flag,min_early_pickup_date,max_early_pickup_date)
    logmsg("=====inland_zb_list"+common.toJson(inland_zb_list))

    //筛选国内询价标费率
    var inland_xj_list=common.tm_inland_xj_rate_mate_line($,rows[0],multi_time_flag,min_early_pickup_date,max_early_pickup_date)
    logmsg("=====inland_xj_list"+common.toJson(inland_xj_list))

    //筛选国内单拖报价费率
    var inland_dt_list=common.tm_inland_dt_rate_mate_line($,rows[0],multi_time_flag,min_early_pickup_date,max_early_pickup_date)
    logmsg("=====inland_dt_list"+common.toJson(inland_dt_list))


    //筛选国内竞价商务谈判费率
    var inland_jj_tp_list=common.tm_inland_jj_tp_rate_mate_line($,rows[0],multi_time_flag,min_early_pickup_date,max_early_pickup_date)
    logmsg("=====inland_jj_tp_list"+common.toJson(inland_jj_tp_list))

    response.code = 'dataset_set'
    response.data = common.createDataset(
        {
            name: 'inland_city_to_city',
            value: {
                rows: city_to_city_list
            }
        },{
            name: 'city_to_city_zx_list',
            value: {
                rows: city_to_city_zx_list
            }
        },{
            name: 'city_to_city_fx_list',
            value: {
                rows: city_to_city_fx_list
            }
        },{
            name: 'city_to_city_zd_list',
            value: {
                rows: city_to_city_zd_list
            }
        },{
            name: 'inland_zb_list',
            value: {
                rows: inland_zb_list
            }
        },{
            name: 'inland_xj_list',
            value: {
                rows: inland_xj_list
            }
        },{
            name: 'inland_dt_list',
            value: {
                rows: inland_dt_list
            }
        },{
            name: 'inland_jj_tp_list',
            value: {
                rows: inland_jj_tp_list
            }
        }
    )


}
//国内大表格-城市到城市费率选择
common.tm_city_to_city_rate_mate_line = function ($,order_release,multi_time_flag,min_early_pickup_date,max_early_pickup_date){
    logmsg("==========tm_ocean_rate_mate========start=======");
    var source_location_city = order_release.source_location_city;  //起始地城市
    var dest_location_city = order_release.dest_location_city;  //目的地城市

    // 1、数据校验
    // 2、匹配费率
    //var attribute=common.tm_get_equipment_para_name($,order_release.equipment)
    if(multi_time_flag){
        var rate_list=$.queryService.select("tm_basic_rate_line_with_head")
            .eq("head__rate_name","国内陆运费率")
            .eq("head__rate_type","国内大表格城市-城市")
            .ne("head__data_source","TMS4")
            .eq("equipment",order_release.equipment)
            .eq("head__execute_bu",order_release.execute_bu)
            .eq("head__rate_status","1")
            .eq("head__source_location_city",common.get_real_city($,source_location_city))
            .eq("head__dest_location_city",dest_location_city)
            .le("head__effective_date",min_early_pickup_date)
            .ge("head__expiration_date",max_early_pickup_date)
            .orderBy("price", "ASC")
            .findAll()
        logmsg("====查到的国内大表格费率为"+common.toJson(rate_list))
        return rate_list
    }else{
        var rate_list=$.queryService.select("tm_basic_rate_line_with_head")
            .eq("head__rate_name","国内陆运费率")
            .eq("head__rate_type","国内大表格城市-城市")
            .ne("head__data_source","TMS4")
            .eq("equipment",order_release.equipment)
            .eq("head__execute_bu",order_release.execute_bu)
            .eq("head__rate_status","1")
            .eq("head__source_location_city",common.get_real_city($,source_location_city))
            .eq("head__dest_location_city",dest_location_city)
            .le("head__effective_date",order_release.early_pickup_date)
            .ge("head__expiration_date",order_release.early_pickup_date)
            .orderBy("price", "ASC")
            .findAll()
        logmsg("====查到的国内大表格费率为"+common.toJson(rate_list))
        return rate_list
    }

}
//国内大表格-城市到城市(直销)费率选择
common.tm_city_to_city_zx_rate_mate_line = function ($,order_release,multi_time_flag,min_early_pickup_date,max_early_pickup_date){
    logmsg("==========tm_ocean_rate_mate========start=======");
    var source_location_city = order_release.source_location_city;  //起始地城市
    var dest_location_city = order_release.dest_location_city;  //目的地城市
    // 1、数据校验
    // 2、匹配费率
    if(multi_time_flag){
        var rate_list=$.queryService.select("tm_basic_rate_line_with_head")
            .eq("head__rate_name","国内陆运费率")
            .eq("head__rate_type","国内大表格城市-城市")
            .ne("head__data_source","TMS4")
            .eq("equipment",order_release.equipment)
            .eq("head__execute_bu",order_release.execute_bu)
            .eq("head__rate_status","1")
            .eq("head__source_location_city",common.get_real_city($,source_location_city))
            .eq("head__dest_location_city",dest_location_city)
            .eq("head__channel",'UTILITY')
            .le("head__effective_date",min_early_pickup_date)
            .ge("head__expiration_date",max_early_pickup_date)
            .orderBy("price", "ASC")
            .findAll()
        logmsg("====查到的国内大表格直销费率为"+common.toJson(rate_list))
        return rate_list
    }else{
        var rate_list=$.queryService.select("tm_basic_rate_line_with_head")
            .eq("head__rate_name","国内陆运费率")
            .eq("head__rate_type","国内大表格城市-城市")
            .ne("head__data_source","TMS4")
            .eq("equipment",order_release.equipment)
            .eq("head__execute_bu",order_release.execute_bu)
            .eq("head__rate_status","1")
            .eq("head__source_location_city",common.get_real_city($,source_location_city))
            .eq("head__dest_location_city",dest_location_city)
            .eq("head__channel",'UTILITY')
            .le("head__effective_date",order_release.early_pickup_date)
            .ge("head__expiration_date",order_release.early_pickup_date)
            .orderBy("price", "ASC")
            .findAll()
        logmsg("====查到的国内大表格直销费率为"+common.toJson(rate_list))
        return rate_list
    }


}

//国内大表格-城市到城市(分销)费率选择
common.tm_city_to_city_fx_rate_mate_line = function ($,order_release,multi_time_flag,min_early_pickup_date,max_early_pickup_date){
    logmsg("==========tm_ocean_rate_mate========start=======");
    var source_location_city = order_release.source_location_city;  //起始地城市
    var dest_location_city = order_release.dest_location_city;  //目的地城市
    // 1、数据校验
    // 2、匹配费率
    //var attribute=common.tm_get_equipment_para_name($,order_release.equipment)
    if(multi_time_flag){
        var rate_list=$.queryService.select("tm_basic_rate_line_with_head")
            .eq("head__rate_name","国内陆运费率")
            .eq("head__rate_type","国内大表格城市-城市")
            .ne("head__data_source","TMS4")
            .eq("equipment",order_release.equipment)
            .eq("head__execute_bu",order_release.execute_bu)
            .eq("head__rate_status","1")
            .eq("head__source_location_city",common.get_real_city($,source_location_city))
            .eq("head__dest_location_city",dest_location_city)
            .eq("head__channel",'DISTRIBUTION')
            .le("head__effective_date",min_early_pickup_date)
            .ge("head__expiration_date",max_early_pickup_date)
            .orderBy("price", "ASC")
            .findAll()
        logmsg("====查到的国内大表格分销费率为"+common.toJson(rate_list))
        return rate_list
    }else{
        var rate_list=$.queryService.select("tm_basic_rate_line_with_head")
            .eq("head__rate_name","国内陆运费率")
            .eq("head__rate_type","国内大表格城市-城市")
            .ne("head__data_source","TMS4")
            .eq("equipment",order_release.equipment)
            .eq("head__execute_bu",order_release.execute_bu)
            .eq("head__rate_status","1")
            .eq("head__source_location_city",common.get_real_city($,source_location_city))
            .eq("head__dest_location_city",dest_location_city)
            .eq("head__channel",'DISTRIBUTION')
            .le("head__effective_date",order_release.early_pickup_date)
            .ge("head__expiration_date",order_release.early_pickup_date)
            .orderBy("price", "ASC")
            .findAll()
        logmsg("====查到的国内大表格分销费率为"+common.toJson(rate_list))
        return rate_list
    }


}
//国内大表格-站点到站点费率选择
common.tm_city_to_city_zd_rate_mate_line = function ($,order_release,multi_time_flag,min_early_pickup_date,max_early_pickup_date){
    logmsg("==========tm_ocean_rate_mate========start=======");
    //匹配费率
    //var attribute=common.tm_get_equipment_para_name($,order_release.equipment)
    if(multi_time_flag){
        var rate_list=$.queryService.select("tm_basic_rate_line_with_head")
            .eq("head__rate_name","国内陆运费率")
            .eq("head__rate_type","国内大表格点-点")
            .ne("head__data_source","TMS4")
            .eq("equipment",order_release.equipment)
            .eq("head__execute_bu",order_release.execute_bu)
            .eq("head__rate_status","1")
            .eq("head__source_location_id",order_release.source_location_id)
            .eq("head__dest_location_id",order_release.dest_location_id)
            .le("head__effective_date",min_early_pickup_date)
            .ge("head__expiration_date",max_early_pickup_date)
            .orderBy("price", "ASC")
            .findAll()
        logmsg("====查到的国内大表格-站点到站点费率为"+common.toJson(rate_list))
        return rate_list
    }else{
        var rate_list=$.queryService.select("tm_basic_rate_line_with_head")
            .eq("head__rate_name","国内陆运费率")
            .eq("head__rate_type","国内大表格点-点")
            .ne("head__data_source","TMS4")
            .eq("equipment",order_release.equipment)
            .eq("head__execute_bu",order_release.execute_bu)
            .eq("head__rate_status","1")
            .eq("head__source_location_id",order_release.source_location_id)
            .eq("head__dest_location_id",order_release.dest_location_id)
            .le("head__effective_date",order_release.early_pickup_date)
            .ge("head__expiration_date",order_release.early_pickup_date)
            .orderBy("price", "ASC")
            .findAll()
        logmsg("====查到的国内大表格-站点到站点费率为"+common.toJson(rate_list))
        return rate_list
    }


}
//国内招标费率选择
common.tm_inland_zb_rate_mate_line = function ($,order_release,multi_time_flag,min_early_pickup_date,max_early_pickup_date){
    logmsg("==========tm_inland_zb_rate_mate========start=======");
    //匹配费率
    //var attribute=common.tm_get_equipment_para_name($,order_release.equipment)
    if(multi_time_flag){
        var rate_list=$.queryService.select("tm_basic_rate_line_with_head")
            .eq("head__quotation_form","1")
            .eq("head__rate_name","国内陆运费率")
            .ne("head__data_source","TMS4")
            .eq("equipment",order_release.equipment)
            .eq("head__execute_bu",order_release.execute_bu)
            .eq("head__rate_status","1")
            .eq("head__source_location_id",order_release.source_location_id)
            .eq("head__dest_location_id",order_release.dest_location_id)
            .le("head__effective_date",min_early_pickup_date)
            .ge("head__expiration_date",max_early_pickup_date)
            .orderBy("price", "ASC")
            .findAll()
        logmsg("====查到的国内招标费率为"+common.toJson(rate_list))
        return rate_list
    }else{
        var rate_list=$.queryService.select("tm_basic_rate_line_with_head")
            .eq("head__quotation_form","1")
            .eq("head__rate_name","国内陆运费率")
            .ne("head__data_source","TMS4")
            .eq("equipment",order_release.equipment)
            .eq("head__execute_bu",order_release.execute_bu)
            .eq("head__rate_status","1")
            .eq("head__source_location_id",order_release.source_location_id)
            .eq("head__dest_location_id",order_release.dest_location_id)
            .le("head__effective_date",order_release.early_pickup_date)
            .ge("head__expiration_date",order_release.early_pickup_date)
            .orderBy("price", "ASC")
            .findAll()
        logmsg("====查到的国内招标费率为"+common.toJson(rate_list))
        return rate_list
    }


}
//国内询价费率选择
common.tm_inland_xj_rate_mate_line = function ($,order_release,multi_time_flag,min_early_pickup_date,max_early_pickup_date){
    logmsg("==========tm_inland_xj_rate_mate========start=======");
    //匹配费率
    if(multi_time_flag){
        var rate_list=$.queryService.select("tm_basic_rate_line_with_head")
            .eq("head__quotation_form","2")
            .eq("head__rate_name","国内陆运费率")
            .ne("head__data_source","TMS4")
            .eq("equipment",order_release.equipment)
            .eq("head__execute_bu",order_release.execute_bu)
            .eq("head__rate_status","1")
            .eq("head__source_location_id",order_release.source_location_id)
            .eq("head__dest_location_id",order_release.dest_location_id)
            .le("head__effective_date",min_early_pickup_date)
            .ge("head__expiration_date",max_early_pickup_date)
            .orderBy("price", "ASC")
            .findAll()
        logmsg("====查到的国内询价费率为"+common.toJson(rate_list))
        return rate_list
    }else{
        var rate_list=$.queryService.select("tm_basic_rate_line_with_head")
            .eq("head__quotation_form","2")
            .eq("head__rate_name","国内陆运费率")
            .ne("head__data_source","TMS4")
            .eq("equipment",order_release.equipment)
            .eq("head__execute_bu",order_release.execute_bu)
            .eq("head__rate_status","1")
            .eq("head__source_location_id",order_release.source_location_id)
            .eq("head__dest_location_id",order_release.dest_location_id)
            .le("head__effective_date",order_release.early_pickup_date)
            .ge("head__expiration_date",order_release.early_pickup_date)
            .orderBy("price", "ASC")
            .findAll()
        logmsg("====查到的国内询价费率为"+common.toJson(rate_list))
        return rate_list
    }


}
//国内单拖报价费率选择
common.tm_inland_dt_rate_mate_line = function ($,order_release,multi_time_flag,min_early_pickup_date,max_early_pickup_date){
    logmsg("==========tm_inland_dt_rate_mate========start=======");
    //匹配费率
    if(multi_time_flag){
        var rate_list=$.queryService.select("tm_basic_rate_line_with_head")
            .in("head__quotation_form","1,2")
            .ne("head__data_source","TMS4")
            .eq("equipment",order_release.equipment)
            .in("head__equipment","公路按托,公水按托,公铁按托")
            .eq("head__execute_bu",order_release.execute_bu)
            .eq("head__rate_status","1")
            .le("head__effective_date",min_early_pickup_date)
            .ge("head__expiration_date",max_early_pickup_date)
            .orderBy("price", "ASC")
            .findAll()
        logmsg("====查到的国内单拖报价费率为"+common.toJson(rate_list))
        var result_list=common.arrayList()
        if(rate_list.size()>0){
            rate_list.forEach(function (rate){
                if((rate.head__source_location_name==order_release.source_location_name || rate.head__source_location_city==order_release.source_location_city) && (rate.head__dest_location_name==order_release.dest_location_name || rate.head__dest_location_city==order_release.dest_location_city)){
                    result_list.add(rate)
                }
            })
        }
        logmsg("====最终的国内单拖报价费率为"+common.toJson(result_list))
        return result_list
    }else{
        var rate_list=$.queryService.select("tm_basic_rate_line_with_head")
            .in("head__quotation_form","1,2")
            .ne("head__data_source","TMS4")
            .eq("equipment",order_release.equipment)
            .in("head__equipment","公路按托,公水按托,公铁按托")
            .eq("head__execute_bu",order_release.execute_bu)
            .eq("head__rate_status","1")
            .le("head__effective_date",order_release.early_pickup_date)
            .ge("head__expiration_date",order_release.early_pickup_date)
            .orderBy("price", "ASC")
            .findAll()
        logmsg("====查到的国内单拖报价费率为"+common.toJson(rate_list))
        var result_list=common.arrayList()
        if(rate_list.size()>0){
            rate_list.forEach(function (rate){
                if((rate.head__source_location_id.toString()==order_release.source_location_id.toString() || rate.head__source_location_city==order_release.source_location_city) && (rate.head__dest_location_id.toString()==order_release.dest_location_id.toString() || rate.head__dest_location_city==order_release.dest_location_city)){
                    result_list.add(rate)
                }
            })
        }
        logmsg("====最终的国内单拖报价费率为"+common.toJson(result_list))
        return result_list
    }

}

//国内竞价谈判费率选择
common.tm_inland_jj_tp_rate_mate_line = function ($,order_release,multi_time_flag,min_early_pickup_date,max_early_pickup_date){
    logmsg("==========tm_inland_jj_tp_rate_mate========start=======");
    if(multi_time_flag){
        //匹配费率
        var rate_list=$.queryService.select("tm_basic_rate_line_with_head")
            .in("head__quotation_form","6,7")
            .eq("head__rate_name","国内陆运费率")
            .ne("head__data_source","TMS4")
            .eq("equipment",order_release.equipment)
            .eq("head__execute_bu",order_release.execute_bu)
            .eq("head__rate_status","1")
            .eq("head__source_location_id",order_release.source_location_id)
            .eq("head__dest_location_id",order_release.dest_location_id)
            .le("head__effective_date",min_early_pickup_date)
            .ge("head__expiration_date",max_early_pickup_date)
            .orderBy("price", "ASC")
            .findAll()
        logmsg("====查到的国内竞价谈判费率为"+common.toJson(rate_list))
        return rate_list
    }else{
        //匹配费率
        var rate_list=$.queryService.select("tm_basic_rate_line_with_head")
            .in("head__quotation_form","6,7")
            .eq("head__rate_name","国内陆运费率")
            .ne("head__data_source","TMS4")
            .eq("equipment",order_release.equipment)
            .eq("head__execute_bu",order_release.execute_bu)
            .eq("head__rate_status","1")
            .eq("head__source_location_id",order_release.source_location_id)
            .eq("head__dest_location_id",order_release.dest_location_id)
            .le("head__effective_date",order_release.early_pickup_date)
            .ge("head__expiration_date",order_release.early_pickup_date)
            .orderBy("price", "ASC")
            .findAll()
        logmsg("====查到的国内竞价谈判费率为"+common.toJson(rate_list))
        return rate_list
    }


}
//国内组件大表格-城市到城市选定合同
actions.tm_inland_city_to_city_choose_contract_line = function ($, namespace, request, response) {

    var query=request.body.aux.query
    var source_location_city=request.body.aux.source_location_city
    var dest_location_city=request.body.aux.dest_location_city
    var equipment=request.body.aux.equipment
    var early_pickup_date=request.body.aux.early_pickup_date
    var channel=request.body.aux.channel
    var rows = request.body.selectedRows
    var dispatch_status = request.body.aux.dispatch_status;
    var order_release_id_list=common.arrayList()
    for (var key in query) {
        if (key=='id'){
            if(!common.isNullOrEmpty(query[key])){
                order_release_id_list.add(query[key])
            }
        }else{
            if(!common.isNullOrEmpty(key)){
               order_release_id_list.add(key)
            }
        }
    }
    logmsg("======early_pickup_date为"+new Date(early_pickup_date).getTime())
    logmsg("======生效期的时间戳为"+new Date(rows[0].head__effective_date).getTime())
    logmsg("======勾选费率为"+common.toJson(rows))
    //var attribute=common.tm_get_equipment_para_name($,equipment)
    if (rows.size()!=1){
        throw '请勾选一条费率进行选择!'
    }else{
        if (rows[0].head__source_location_city!=source_location_city){
            throw '始发地城市不匹配,不能选择此费率'
        }else if(rows[0].head__dest_location_city!=dest_location_city){
            throw '目的地城市不匹配,不能选择此费率'
        }else if(rows[0].equipment!=equipment){
            throw '车型不匹配,不能选择此费率'
        }else if(new Date(rows[0].head__effective_date).getTime() > new Date(early_pickup_date).getTime() || new Date(rows[0].head__expiration_date).getTime() < new Date(early_pickup_date).getTime()){
            throw '要求提货时间不在费率有效期内,不能选择此费率'
        }
        if(!common.isNullOrEmpty(channel) && rows[0].head__channel!=channel){
            throw '销售类型不匹配,不能选择此费率'
        }

    }
    //更新此费率
    var or_list=$.queryService.select("tm_order_release").in("id", order_release_id_list).findAll()
    or_list.forEach(function (or){
        or.land_rate_time=or.early_pickup_date
    })
    $.queryService.batchUpdate("tm_order_release", or_list,"land_rate_time")

    if(common.isNullOrEmpty(rows[0].head__carrier)){
        $.queryService.createUpdate("tm_order_release").in("id", order_release_id_list)
            .set("land_rate_id", rows[0].head__id)//国内陆运费率
            .set("land_rate_name", rows[0].head__rate_mark)
            .set("land_rate_label", rows[0].head__rate_geo_desc)
            .update()
    }else{
        $.queryService.createUpdate("tm_order_release").in("id", order_release_id_list)
            .set("land_rate_id", rows[0].head__id)//国内陆运费率
            .set("land_rate_name", rows[0].head__rate_mark)
            .set("land_rate_label", rows[0].head__rate_geo_desc)
            .set("carrier", rows[0].head__carrier)
            .set("carrier_id", rows[0].head__carrier_id)
            .update()
    }
    //========判断是否调度成功============
    if(dispatch_status=="OR_PLANNED"){
        //如果调度成功，只更新费率，不更新承运商;拖车费率
        var shipmentList=$.queryService.select("tm_shipment").in("order_release_id",order_release_id_list)
                                                              .in("shipment_type","1,2").findAll();
        shipmentList.forEach(function (item){
            if(!common.isNullOrEmpty(rows[0].head__carrier_id) && item.carrier_id.toString()!=rows[0].head__carrier_id.toString()){
                throw '选中费率的承运商和订单、运单不一致，请重新选择正确的费率或取消调度！'
            }
            item.put("land_rate_id",rows[0].head__id)//国内陆运费率
            item.put("land_rate_name",rows[0].head__rate_mark)
            item.put("land_rate_label",rows[0].head__rate_geo_desc)//国内陆运费率标号
        })
        $.queryService.batchUpdate("tm_shipment",shipmentList,"land_rate_id","land_rate_name","land_rate_label")

        var settlement_list=$.queryService.select("tm_settlement").in("order_release_id",order_release_id_list)
                                                                    .in("shipment_type","1,2").findAll();
        if(settlement_list.size()>0){
            settlement_list.forEach(function (item){
                item.put("land_rate_id",rows[0].head__id)//国内陆运费率
                item.put("land_rate_name",rows[0].head__rate_mark)
                item.put("land_rate_label",rows[0].head__rate_geo_desc)//国内陆运费率标号
            })
            $.queryService.batchUpdate("tm_settlement",settlement_list,"land_rate_id","land_rate_name","land_rate_label")
        }
        //调用重新计费
        try {
            //调用计费方法
            var sendList=[];//定义object数组
            shipmentList.forEach(function (st){
                sendList.push(st);
            })
            //调用计费方法
            $.createTaskExecutor('tm_billing_by_or_asyn').execute(sendList);
         } catch (e) {
             logmsg("====国内陆运用计费方法:"+e)
         }
     }
    //如果等于调度成功，还需更新运单信息
    response.message="选中成功"
}
//国内组件大表格-站点到站点选定合同
actions.tm_inland_stop_to_stop_choose_contract_line = function ($, namespace, request, response) {

    var query=request.body.aux.query
    var source_location_name=request.body.aux.source_location_name
    var dest_location_name=request.body.aux.dest_location_name
    var equipment=request.body.aux.equipment
    var early_pickup_date=request.body.aux.early_pickup_date
    var rows = request.body.selectedRows
    var dispatch_status = request.body.aux.dispatch_status;
    var order_release_id_list=common.arrayList()
    logmsg("======query===="+query)
    for (var key in query) {
        if (key=='id'){
             if(!common.isNullOrEmpty(query[key])){
                order_release_id_list.add(query[key])
             }
        }else{
            if(!common.isNullOrEmpty(key)){
              order_release_id_list.add(key)
            }
        }
    }
    logmsg("======early_pickup_date为"+new Date(early_pickup_date).getTime())
    logmsg("======生效期的时间戳为"+new Date(rows[0].head__effective_date).getTime())
    logmsg("======勾选费率为"+common.toJson(rows))
    //var attribute=common.tm_get_equipment_para_name($,equipment)
    if (rows.size()!=1){
        throw '请勾选一条费率进行选择!'
    }else{
        if (rows[0].head__source_location_name!=source_location_name){
            throw '始发地不匹配,不能选择此费率'
        }else if(rows[0].head__dest_location_name!=dest_location_name){
            throw '目的地不匹配,不能选择此费率'
        }else if(rows[0].equipment!=equipment){
            throw '车型不匹配,不能选择此费率'
        }else if(new Date(rows[0].head__effective_date).getTime() > new Date(early_pickup_date).getTime() || new Date(rows[0].head__expiration_date).getTime() < new Date(early_pickup_date).getTime()){
            throw '预计提货时间不在费率有效期内,不能选择此费率'
        }

    }
    logmsg("=====订单列表为"+order_release_id_list)
    logmsg("=====订单列表2为"+common.toJson(order_release_id_list))
    var or_list=$.queryService.select("tm_order_release").in("id", order_release_id_list).findAll()
    or_list.forEach(function (or){
        or.land_rate_time=or.early_pickup_date
    })
    $.queryService.batchUpdate("tm_order_release", or_list,"land_rate_time")

    if(common.isNullOrEmpty(rows[0].head__carrier)){
        //更新此费率
        $.queryService.createUpdate("tm_order_release").in("id", order_release_id_list)
            .set("land_rate_id", rows[0].head__id)//国内陆运费率
            .set("land_rate_name", rows[0].head__rate_mark)
            .set("land_rate_label", rows[0].head__rate_geo_desc)
            .update()
    }else{
        //更新此费率
        $.queryService.createUpdate("tm_order_release").in("id", order_release_id_list)
            .set("land_rate_id", rows[0].head__id)//国内陆运费率
            .set("land_rate_name", rows[0].head__rate_mark)
            .set("land_rate_label", rows[0].head__rate_geo_desc)
            .set("carrier", rows[0].head__carrier)
            .set("carrier_id", rows[0].head__carrier_id)
            .update()
    }
    //========判断是否调度成功============
    if(dispatch_status=="OR_PLANNED"){
        //如果调度成功，只更新费率，不更新承运商;拖车费率
        var shipmentList=$.queryService.select("tm_shipment").in("order_release_id",order_release_id_list)
                                                            .in("shipment_type","1,2").findAll();

      shipmentList.forEach(function (item){
           if(!common.isNullOrEmpty(rows[0].head__carrier_id) && item.carrier_id.toString()!=rows[0].head__carrier_id.toString()){
                throw '选中费率的承运商和订单、运单不一致，请重新选择正确的费率或取消调度！'
            }
                item.put("land_rate_id",rows[0].head__id)//国内陆运费率
                item.put("land_rate_name",rows[0].head__rate_mark)
                item.put("land_rate_label",rows[0].head__rate_geo_desc)//国内陆运费率标号
            })
        $.queryService.batchUpdate("tm_shipment",shipmentList,"land_rate_id","land_rate_name","land_rate_label")

        var settlement_list=$.queryService.select("tm_settlement").in("order_release_id",order_release_id_list)
                                                                    .in("shipment_type","1,2").findAll();
        if(settlement_list.size()>0){
            settlement_list.forEach(function (item){
                item.put("land_rate_id",rows[0].head__id)//国内陆运费率
                item.put("land_rate_name",rows[0].head__rate_mark)
                item.put("land_rate_label",rows[0].head__rate_geo_desc)//国内陆运费率标号
            })
            $.queryService.batchUpdate("tm_settlement",settlement_list,"land_rate_id","land_rate_name","land_rate_label")
        }
        //调用重新计费
        try {
            //调用计费方法
            var sendList=[];//定义object数组
            shipmentList.forEach(function (st){
                sendList.push(st);
            })
            //调用计费方法
            $.createTaskExecutor('tm_billing_by_or_asyn').execute(sendList);
        } catch (e) {
            logmsg("====国内陆运调用计费方法:"+e)
        }
    }

    response.message="选中成功"
}
//国内招标费率选定合同
actions.tm_inland_zb_xj_choose_contract_line = function ($, namespace, request, response) {

    var query=request.body.aux.query
    var source_location_name=request.body.aux.source_location_name
    var dest_location_name=request.body.aux.dest_location_name
    var equipment=request.body.aux.equipment
    var early_pickup_date=request.body.aux.early_pickup_date
    var rows = request.body.selectedRows
    var dispatch_status = request.body.aux.dispatch_status;
    var order_release_id_list=common.arrayList()
    for (var key in query) {
        if (key=='id'){
            if(!common.isNullOrEmpty(query[key])){
                order_release_id_list.add(query[key])
            }
        }else{
            if(!common.isNullOrEmpty(key)){
              order_release_id_list.add(key)
            }
        }
    }
    logmsg("======early_pickup_date为"+new Date(early_pickup_date).getTime())
    logmsg("======生效期的时间戳为"+new Date(rows[0].head__effective_date).getTime())
    logmsg("======勾选费率为"+common.toJson(rows))
    var attribute=common.tm_get_equipment_para_name($,equipment)
    if (rows.size()!=1){
        throw '请勾选一条费率进行选择!'
    }else{
        if (rows[0].head__source_location_name!=source_location_name){
            throw '始发地不匹配,不能选择此费率'
        }else if(rows[0].head__dest_location_name!=dest_location_name){
            throw '目的地不匹配,不能选择此费率'
        }else if(rows[0].equipment!=equipment){
            throw '车型不匹配,不能选择此费率'
        }else if(new Date(rows[0].head__effective_date).getTime() > new Date(early_pickup_date).getTime() || new Date(rows[0].head__expiration_date).getTime() < new Date(early_pickup_date).getTime()){
            throw '预计提货时间不在费率有效期内,不能选择此费率'
        }

    }
    var or_list=$.queryService.select("tm_order_release").in("id", order_release_id_list).findAll()
    or_list.forEach(function (or){
        or.land_rate_time=or.early_pickup_date
    })
    $.queryService.batchUpdate("tm_order_release", or_list,"land_rate_time")

    if(common.isNullOrEmpty(rows[0].head__carrier)){
        //更新此费率
        $.queryService.createUpdate("tm_order_release").in("id", order_release_id_list)
            .set("land_rate_id", rows[0].head__id)//国内陆运费率
            .set("land_rate_name", rows[0].head__rate_mark)
            .set("land_rate_label", rows[0].head__rate_geo_desc)
            .update()
    }else{
        //更新此费率
        $.queryService.createUpdate("tm_order_release").in("id", order_release_id_list)
            .set("land_rate_id", rows[0].head__id)//国内陆运费率
            .set("land_rate_name", rows[0].head__rate_mark)
            .set("land_rate_label", rows[0].head__rate_geo_desc)
            .set("carrier", rows[0].head__carrier)
            .set("carrier_id", rows[0].head__carrier_id)
            .update()
    }
    //========判断是否调度成功============
    if(dispatch_status=="OR_PLANNED"){
        //如果调度成功，只更新费率，不更新承运商;国内陆运费率
        var shipmentList=$.queryService.select("tm_shipment").in("order_release_id",order_release_id_list)
                                                              .in("shipment_type","1,2").findAll();
        shipmentList.forEach(function (item){
            if(!common.isNullOrEmpty(rows[0].head__carrier_id) && item.carrier_id.toString()!=rows[0].head__carrier_id.toString()){
                throw '选中费率的承运商和订单、运单不一致，请重新选择正确的费率或取消调度！'
            }
            item.put("land_rate_id",rows[0].head__id)//国内陆运费率
            item.put("land_rate_name",rows[0].head__rate_mark)
            item.put("land_rate_label",rows[0].head__rate_geo_desc)
        })
        $.queryService.batchUpdate("tm_shipment",shipmentList,"land_rate_id","land_rate_name","land_rate_label")
        var settlement_list=$.queryService.select("tm_settlement").in("order_release_id",order_release_id_list)
                                                                    .in("shipment_type","1,2").findAll();
        if(settlement_list.size()>0){
            settlement_list.forEach(function (item){
                item.put("land_rate_id",rows[0].head__id)//国内陆运费率
                item.put("land_rate_name",rows[0].head__rate_mark)
                item.put("land_rate_label",rows[0].head__rate_geo_desc)//国内陆运费率标号
            })
            $.queryService.batchUpdate("tm_settlement",settlement_list,"land_rate_id","land_rate_name","land_rate_label")
        }
        //调用重新计费
        try {
            //调用计费方法
            var sendList=[];//定义object数组
            shipmentList.forEach(function (st){
                sendList.push(st);
            })
            //调用计费方法
            $.createTaskExecutor('tm_billing_by_or_asyn').execute(sendList);
         } catch (e) {
             logmsg("====国内陆运调用计费方法:"+e)
         }
     }
    response.message="选中成功"
}
//国内单拖报价费率选定合同
actions.tm_inland_dt_choose_contract_line = function ($, namespace, request, response) {

    var query=request.body.aux.query
    var source_location_name=request.body.aux.source_location_name
    var source_location_city=request.body.aux.source_location_city
    var dest_location_name=request.body.aux.dest_location_name
    var dest_location_city=request.body.aux.dest_location_city
    var equipment=request.body.aux.equipment
    var early_pickup_date=request.body.aux.early_pickup_date
    var rows = request.body.selectedRows
    var dispatch_status = request.body.aux.dispatch_status;
    var order_release_id_list=common.arrayList()
    for (var key in query) {
        if (key=='id'){
            if(!common.isNullOrEmpty(query[key])){
                order_release_id_list.add(query[key])
            }
        }else{
            if(!common.isNullOrEmpty(key)){
              order_release_id_list.add(key)
            }
        }
    }
    logmsg("======early_pickup_date为"+new Date(early_pickup_date).getTime())
    logmsg("======生效期的时间戳为"+new Date(rows[0].head__effective_date).getTime())
    logmsg("======勾选费率为"+common.toJson(rows))
    //var attribute=common.tm_get_equipment_para_name($,equipment)
    var or_list=$.queryService.select("tm_order_release").in("id", order_release_id_list).findAll()
    or_list.forEach(function (or){
        or.land_rate_time=or.early_pickup_date
    })
    $.queryService.batchUpdate("tm_order_release", or_list,"land_rate_time")

    if (rows.size()!=1){
        throw '请勾选一条费率进行选择!'
    }else{
        if(rows[0].equipment!=equipment){
            throw '车型不匹配,不能选择此费率'
        }else if(new Date(rows[0].head__effective_date).getTime() > new Date(early_pickup_date).getTime() || new Date(rows[0].head__expiration_date).getTime() < new Date(early_pickup_date).getTime()){
            throw '要求提货时间不在费率有效期内,不能选择此费率'
        }else if(!(rows[0].head__source_location_name==source_location_name || rows[0].head__source_location_city==source_location_city) && (rows[0].head__dest_location_name==dest_location_name || rows[0].head__dest_location_city==dest_location_city)){
            throw '始发地及城市或目的地及城市不匹配,不能选择此费率'
        }

    }
    if(common.isNullOrEmpty(rows[0].head__carrier)){
        //更新此费率
        $.queryService.createUpdate("tm_order_release").in("id", order_release_id_list)
            .set("land_rate_id", rows[0].head__id)//国内陆运费率
            .set("land_rate_name", rows[0].head__rate_mark)
            .set("land_rate_label", rows[0].head__rate_geo_desc)
            .update()
    }else{
        //更新此费率
        $.queryService.createUpdate("tm_order_release").in("id", order_release_id_list)
            .set("land_rate_id", rows[0].head__id)//国内陆运费率
            .set("land_rate_name", rows[0].head__rate_mark)
            .set("land_rate_label", rows[0].head__rate_geo_desc)
            .set("carrier", rows[0].head__carrier)
            .set("carrier_id", rows[0].head__carrier_id)
            .update()
    }
     //========判断是否调度成功============
     if(dispatch_status=="OR_PLANNED"){
        //如果调度成功，只更新费率，不更新承运商;国内陆运费率
        var shipmentList=$.queryService.select("tm_shipment").in("order_release_id",order_release_id_list)
                                                              .in("shipment_type","1,2").findAll();
        shipmentList.forEach(function (item){
            if(!common.isNullOrEmpty(rows[0].head__carrier_id) && item.carrier_id.toString()!=rows[0].head__carrier_id.toString()){
                throw '选中费率的承运商和订单、运单不一致，请重新选择正确的费率或取消调度！'
            }
            item.put("land_rate_id",rows[0].head__id)//国内陆运费率
            item.put("land_rate_name",rows[0].head__rate_mark)
            item.put("land_rate_label",rows[0].head__rate_geo_desc)
        })
        $.queryService.batchUpdate("tm_shipment",shipmentList,"land_rate_id","land_rate_name","land_rate_label")
         var settlement_list=$.queryService.select("tm_settlement").in("order_release_id",order_release_id_list)
                                                                    .in("shipment_type","1,2").findAll();
         if(settlement_list.size()>0){
             settlement_list.forEach(function (item){
                 item.put("land_rate_id",rows[0].head__id)//国内陆运费率
                 item.put("land_rate_name",rows[0].head__rate_mark)
                 item.put("land_rate_label",rows[0].head__rate_geo_desc)//国内陆运费率标号
             })
             $.queryService.batchUpdate("tm_settlement",settlement_list,"land_rate_id","land_rate_name","land_rate_label")
         }
        //调用重新计费
        try {
            //调用计费方法
            var sendList=[];//定义object数组
            shipmentList.forEach(function (st){
                sendList.push(st);
            })
            //调用计费方法
            $.createTaskExecutor('tm_billing_by_or_asyn').execute(sendList);
         } catch (e) {
             logmsg("====国内陆运费调用计费方法:"+e)
         }
     }
    response.message="选中成功"
}

//国内竞价谈判费率选定合同
actions.tm_inland_jj_tp_choose_contract_line = function ($, namespace, request, response) {

    var query=request.body.aux.query
    var source_location_name=request.body.aux.source_location_name
    var dest_location_name=request.body.aux.dest_location_name
    var equipment=request.body.aux.equipment
    var early_pickup_date=request.body.aux.early_pickup_date
    var rows = request.body.selectedRows
    var dispatch_status = request.body.aux.dispatch_status;
    var order_release_id_list=common.arrayList()
    for (var key in query) {
        if (key=='id'){
            if(!common.isNullOrEmpty(query[key])){
                order_release_id_list.add(query[key])
            }
        }else{
            if(!common.isNullOrEmpty(key)){
              order_release_id_list.add(key)
            }
        }
    }
    logmsg("======early_pickup_date为"+new Date(early_pickup_date).getTime())
    logmsg("======生效期的时间戳为"+new Date(rows[0].head__effective_date).getTime())
    logmsg("======勾选费率为"+common.toJson(rows))
    if (rows.size()!=1){
        throw '请勾选一条费率进行选择!'
    }else{
        if (rows[0].head__source_location_name!=source_location_name){
            throw '始发地不匹配,不能选择此费率'
        }else if(rows[0].head__dest_location_name!=dest_location_name){
            throw '目的地不匹配,不能选择此费率'
        }else if(rows[0].equipment!=equipment){
            throw '车型不匹配,不能选择此费率'
        }else if(new Date(rows[0].head__effective_date).getTime() > new Date(early_pickup_date).getTime() || new Date(rows[0].head__expiration_date).getTime() < new Date(early_pickup_date).getTime()){
            throw '预计提货时间不在费率有效期内,不能选择此费率'
        }

    }
    var or_list=$.queryService.select("tm_order_release").in("id", order_release_id_list).findAll()
    or_list.forEach(function (or){
        or.land_rate_time=or.early_pickup_date
    })
    $.queryService.batchUpdate("tm_order_release", or_list,"land_rate_time")

    if(common.isNullOrEmpty(rows[0].head__carrier)){
        //更新此费率
        $.queryService.createUpdate("tm_order_release").in("id", order_release_id_list)
            .set("land_rate_id", rows[0].head__id)//国内陆运费率
            .set("land_rate_name", rows[0].head__rate_mark)
            .set("land_rate_label", rows[0].head__rate_geo_desc)
            .update()
    }else{
        //更新此费率
        $.queryService.createUpdate("tm_order_release").in("id", order_release_id_list)
            .set("land_rate_id", rows[0].head__id)//国内陆运费率
            .set("land_rate_name", rows[0].head__rate_mark)
            .set("land_rate_label", rows[0].head__rate_geo_desc)
            .set("carrier", rows[0].head__carrier)
            .set("carrier_id", rows[0].head__carrier_id)
            .update()
    }
    //========判断是否调度成功============
    if(dispatch_status=="OR_PLANNED"){
        //如果调度成功，只更新费率，不更新承运商;国内陆运费率
        var shipmentList=$.queryService.select("tm_shipment").in("order_release_id",order_release_id_list)
            .in("shipment_type","1,2").findAll();
        shipmentList.forEach(function (item){
            if(!common.isNullOrEmpty(rows[0].head__carrier_id) && item.carrier_id.toString()!=rows[0].head__carrier_id.toString()){
                throw '选中费率的承运商和订单、运单不一致，请重新选择正确的费率或取消调度！'
            }
            item.put("land_rate_id",rows[0].head__id)//国内陆运费率
            item.put("land_rate_name",rows[0].head__rate_mark)
            item.put("land_rate_label",rows[0].head__rate_geo_desc)
        })
        $.queryService.batchUpdate("tm_shipment",shipmentList,"land_rate_id","land_rate_name","land_rate_label")
        var settlement_list=$.queryService.select("tm_settlement").in("order_release_id",order_release_id_list)
                                                                    .in("shipment_type","1,2").findAll();
        if(settlement_list.size()>0){
            settlement_list.forEach(function (item){
                item.put("land_rate_id",rows[0].head__id)//国内陆运费率
                item.put("land_rate_name",rows[0].head__rate_mark)
                item.put("land_rate_label",rows[0].head__rate_geo_desc)//国内陆运费率标号
            })
            $.queryService.batchUpdate("tm_settlement",settlement_list,"land_rate_id","land_rate_name","land_rate_label")
        }
        //调用重新计费
        try {
            //调用计费方法
            var sendList=[];//定义object数组
            shipmentList.forEach(function (st){
                sendList.push(st);
            })
            //调用计费方法
            $.createTaskExecutor('tm_billing_by_or_asyn').execute(sendList);
        } catch (e) {
            logmsg("====国内陆运调用计费方法:"+e)
        }
    }
    response.message="选中成功"
}
/*支架费率自动筛选按钮*/
actions.tm_tbu_automatically_choose_contracts_line = function ($, namespace, request, response) {
    var rows = request.body.selectedRows
    logmsg("====国内组件进来的数据为"+common.toJson(rows))
    //筛选国内大表格城市-城市费率
    var inland_rate=common.tm_inland_rate_mate($,rows[0],common.hashMap(),true)
    logmsg("=====筛选费率_list为"+common.toJson(inland_rate))

    response.code = 'dataset_set'
    response.data = common.createDataset(
        {
            name: 'inland_rate',
            value: {
                rows: inland_rate
            }
        }
    )

}

//国内支架-选定合同
actions.tm_inland_tbu_choose_contract_line = function ($, namespace, request, response) {

    var query=request.body.aux.query
    var source_location_city=request.body.aux.source_location_city
    var dest_location_city=request.body.aux.dest_location_city
    var equipment=request.body.aux.equipment
    var early_pickup_date=request.body.aux.early_pickup_date
    var channel=request.body.aux.channel
    var dispatch_status = request.body.aux.dispatch_status;
    var rows = request.body.selectedRows
    var order_release_id_list=common.arrayList()
    for (var key in query) {
        if (key=='id'){
            order_release_id_list.add(query[key])
        }else{
            order_release_id_list.add(key)
        }
    }
    logmsg("======early_pickup_date为"+new Date(early_pickup_date).getTime())
    logmsg("======生效期的时间戳为"+new Date(rows[0].head__effective_date).getTime())
    logmsg("======勾选费率为"+common.toJson(rows))
    //var attribute=common.tm_get_equipment_para_name($,equipment)
    if (rows.size()!=1){
        throw '请勾选一条费率进行选择!'
    }else{


    }
    //更新此费率
    var or_list=$.queryService.select("tm_order_release").in("id", order_release_id_list).findAll()
    or_list.forEach(function (or){
        or.land_rate_time=or.early_pickup_date
    })
    $.queryService.batchUpdate("tm_order_release", or_list,"land_rate_time")

    if(common.isNullOrEmpty(rows[0].head__carrier)){
        $.queryService.createUpdate("tm_order_release").in("id", order_release_id_list)
            .set("land_rate_id", rows[0].head__id)//国内陆运费率
            .set("land_rate_name", rows[0].head__rate_mark)
            .set("land_rate_label", rows[0].head__rate_geo_desc)
            .update()
    }else{
        $.queryService.createUpdate("tm_order_release").in("id", order_release_id_list)
            .set("land_rate_id", rows[0].head__id)//国内陆运费率
            .set("land_rate_name", rows[0].head__rate_mark)
            .set("land_rate_label", rows[0].head__rate_geo_desc)
            .set("carrier", rows[0].head__carrier)
            .set("carrier_id", rows[0].head__carrier_id)
            .update()
    }
    //========判断是否调度成功============
    if(dispatch_status=="OR_PLANNED"){
        //如果调度成功，只更新费率，不更新承运商;国内陆运费率
        var shipmentList=$.queryService.select("tm_shipment").in("order_release_id",order_release_id_list)
                                                            .in("shipment_type","1,2").findAll();
        shipmentList.forEach(function (item){
            if(!common.isNullOrEmpty(rows[0].head__carrier_id) && item.carrier_id.toString()!=rows[0].head__carrier_id.toString()){
                throw '选中费率的承运商和订单、运单不一致，请重新选择正确的费率或取消调度！'
            }
                item.put("land_rate_id",rows[0].head__id)//国内陆运费率
                item.put("land_rate_name",rows[0].head__rate_mark)
                item.put("land_rate_label",rows[0].head__rate_geo_desc)
            })
        $.queryService.batchUpdate("tm_shipment",shipmentList,"land_rate_id","land_rate_name","land_rate_label")

        var settlement_list=$.queryService.select("tm_settlement").in("order_release_id",order_release_id_list)
                                                                    .in("shipment_type","1,2").findAll();
        if(settlement_list.size()>0){
            settlement_list.forEach(function (item){
                item.put("land_rate_id",rows[0].head__id)//国内陆运费率
                item.put("land_rate_name",rows[0].head__rate_mark)
                item.put("land_rate_label",rows[0].head__rate_geo_desc)//国内陆运费率标号
            })
            $.queryService.batchUpdate("tm_settlement",settlement_list,"land_rate_id","land_rate_name","land_rate_label")
        }
        //调用重新计费
        try {
            //调用计费方法
            var sendList=[];//定义object数组
            shipmentList.forEach(function (st){
                sendList.push(st);
            })
            //调用计费方法
            $.createTaskExecutor('tm_billing_by_or_asyn').execute(sendList);
        } catch (e) {
            logmsg("====国内陆运用计费方法:"+e)
        }
    }
    response.message="选中成功"
}
/*储能国内自动筛选按钮*/
actions.tm_esbu_automatically_choose_contracts_line = function ($, namespace, request, response) {
    var rows = request.body.selectedRows
    logmsg("====国内组件进来的数据为"+common.toJson(rows))
    /*//筛选国内大表格城市-城市费率
    var inland_rate=common.tm_inland_rate_mate($,rows[0],common.hashMap(),true)
    logmsg("=====筛选费率_list1为"+common.toJson(inland_rate))
*/
    var inland_rate=common.tm_esbu_city_district_inland_rate_mate($,rows[0],common.hashMap(),true)
    logmsg("=====筛选费率_list1为"+common.toJson(inland_rate))

    var jt_inland_rate=common.tm_esbu_inland_rate_mate($,rows[0],common.hashMap(),true)
    logmsg("=====筛选费率_list2为"+common.toJson(jt_inland_rate))


    response.code = 'dataset_set'
    response.data = common.createDataset(
        {
            name: 'inland_rate',
            value: {
                rows: inland_rate
            }
        },
        {
            name: 'jt_inland_rate',
            value: {
                rows: jt_inland_rate
            }
        }
    )

}
//国内费率匹配
common.tm_esbu_inland_rate_mate=function ($,order_release,check_map,ignore_carrier) {
    logmsg("=====订单信息为"+common.toJson(order_release))
    if (common.isNullOrEmpty(order_release.early_pickup_date)){
        throw '要求提货时间不能为空'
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
            if (check_list[n].id.toString() == order_release.source_location_id.toString()) {
                order_release.source_location_id=check_list[n].id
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
            throw '系统中不存在的提货地点id:'+order_release.source_location_id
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
            if (check_list[n].id.toString() == order_release.dest_location_id.toString()) {
                order_release.dest_location_id=check_list[n].id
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
            throw '系统中不存在的收货地点id:'+order_release.dest_location_id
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
        //忽略承运商条件
        var rate_list=$.queryService.select("tm_basic_rate_line_with_head")
            .eq("equipment",order_release.equipment)
            .eq("custom_arg1","按阶梯重量")
            .eq("head__rate_name","国内陆运费率")
            .eq("head__rate_status","1")
            .ne("head__data_source","TMS4")
            .eq("head__source_location_name",order_release.source_location_name)
            .eq("head__dest_location_name",order_release.dest_location_name)
            .eq("head__execute_bu",order_release.execute_bu)
            .le("head__effective_date",order_release.early_pickup_date)
            .ge("head__expiration_date",order_release.early_pickup_date)
            .orderBy("price", "ASC")
        if(order_release.execute_bu=='CMBU'){
            rate_list=rate_list.eq("head__channel",order_release.channel).findAll()
        }else{
            //其他bu按照支架判断条件
            /*if(!common.isNullOrEmpty(order_release.land_rate_label)){
                rate_list=rate_list.eq("head__rate_geo_desc",order_release.land_rate_label).findAll()
            }else{
                rate_list=rate_list.findAll()
            }*/
            rate_list=rate_list.findAll()
        }
        var rate_id_list=common.arrayList()
        rate_list.forEach(function (rate){
            rate_id_list.add(rate.id)
        })
        //再用城市匹配
        if(!common.isNullOrEmpty(order_release.source_location_city) && !common.isNullOrEmpty(order_release.dest_location_city)){
            var rate_list2=$.queryService.select("tm_basic_rate_line_with_head")
                .eq("equipment",order_release.equipment)
                .eq("custom_arg1","按阶梯重量")
                .eq("head__rate_name","国内陆运费率")
                .ne("head__data_source","TMS4")
                .eq("head__rate_status","1")
                .eq("head__source_location_city",common.get_real_city($,order_release.source_location_city))
                .eq("head__dest_location_city",common.get_real_city($,order_release.dest_location_city))
                .eq("head__execute_bu",order_release.execute_bu)
                .le("head__effective_date",order_release.early_pickup_date)
                .ge("head__expiration_date",order_release.early_pickup_date)
            if(order_release.execute_bu=='CMBU'){
                rate_list2=rate_list2.eq("head__channel",order_release.channel)
            }else{
                //其他bu按照支架条件筛选
                /*if(!common.isNullOrEmpty(order_release.land_rate_label)){
                    rate_list2=rate_list2.eq("head__rate_geo_desc",order_release.land_rate_label)
                }*/
            }
            if(rate_id_list.length){
                rate_list2=rate_list2.notIn("id",rate_id_list).orderBy("price", "ASC").findAll()
            }else {
                rate_list2=rate_list2.orderBy("price", "ASC").findAll()
            }
            if(rate_list2.length>0){
                rate_list2.forEach(function (rate){
                    rate_id_list.add(rate.id)
                })
            }
            rate_list.addAll(rate_list2)
        }

        //使用区县匹配
        if(!common.isNullOrEmpty(order_release.source_location_district) && !common.isNullOrEmpty(order_release.dest_location_district)){
            var rate_list3=$.queryService.select("tm_basic_rate_line_with_head")
                .eq("equipment",order_release.equipment)
                .eq("custom_arg1","按阶梯重量")
                .eq("head__rate_name","国内陆运费率")
                .ne("head__data_source","TMS4")
                .eq("head__rate_status","1")
                .eq("head__source_location_district",order_release.source_location_district)
                .eq("head__dest_location_district",order_release.dest_location_district)
                .eq("head__execute_bu",order_release.execute_bu)
                .le("head__effective_date",order_release.early_pickup_date)
                .ge("head__expiration_date",order_release.early_pickup_date)
            if(order_release.execute_bu=='CMBU'){
                rate_list3=rate_list3.eq("head__channel",order_release.channel)
            }else{
                //其他bu按照支架条件筛选
                /*if(!common.isNullOrEmpty(order_release.land_rate_label)){
                    rate_list3=rate_list3.eq("head__rate_geo_desc",order_release.land_rate_label)
                }*/
            }
            if(rate_id_list.length){
                rate_list3=rate_list3.notIn("id",rate_id_list).orderBy("price", "ASC").findAll()
            }else {
                rate_list3=rate_list3.orderBy("price", "ASC").findAll()
            }
            rate_list.addAll(rate_list3)
        }
        var attribute=common.get_jt_price_number($,order_release)
        rate_list.forEach(function (rate){
            //计算阶梯费用
            if(attribute=="price"){
                rate.jt_price=rate.price
            }else{
                rate.jt_price=rate.price+(rate[attribute]*parseFloat(order_release.billing_weight))
            }
        })
        common.tm_sort_by_attribute($,rate_list,"jt_price")
        logmsg("=====费率筛选出的list为"+common.toJson(rate_list))
        return rate_list
    }

}


//获取阶梯生成价格字段
common.get_jt_price_number=function ($,order_release){
    if(order_release.billing_weight>1 && order_release.billing_weight<=100){
        return "custom_arg2"
    }else if(order_release.billing_weight>100 && order_release.billing_weight<=200){
        return "custom_arg3"
    }else if(order_release.billing_weight>200 && order_release.billing_weight<=300){
        return "custom_arg4"
    }else if(order_release.billing_weight>300 && order_release.billing_weight<=500){
        return "custom_arg5"
    }else if(order_release.billing_weight>500 && order_release.billing_weight<=1000){
        return "custom_arg6"
    }else if(order_release.billing_weight>1000 && order_release.billing_weight<=2000){
        return "custom_arg7"
    }else if(order_release.billing_weight>2000){
        return "custom_arg8"
    }else{
        return "price"
    }
}


//国内城市-区县费率匹配
common.tm_esbu_city_district_inland_rate_mate=function ($,order_release,check_map,ignore_carrier) {
    logmsg("=====订单信息为"+common.toJson(order_release))
    if (common.isNullOrEmpty(order_release.early_pickup_date)){
        throw '要求提货时间不能为空'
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
            if (check_list[n].id.toString() == order_release.source_location_id.toString()) {
                order_release.source_location_id=check_list[n].id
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
            throw '系统中不存在的提货地点id:'+order_release.source_location_id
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
            if (check_list[n].id.toString() == order_release.dest_location_id.toString()) {
                order_release.dest_location_id=check_list[n].id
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
            throw '系统中不存在的收货地点id:'+order_release.dest_location_id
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
    if (ignore_carrier){
        var rate_list=$.queryService.select("tm_basic_rate_line_with_head")
            .eq("equipment",order_release.equipment)
            .eq("head__rate_name","国内陆运费率")
            .ne("custom_arg1","按阶梯重量")
            .eq("head__rate_status","1")
            .ne("head__data_source","TMS4")
            .eq("head__source_location_id",order_release.source_location_id)
            .eq("head__dest_location_id",order_release.dest_location_id)
            .eq("head__execute_bu",order_release.execute_bu)
            .le("head__effective_date",order_release.early_pickup_date)
            .ge("head__expiration_date",order_release.early_pickup_date)
            .orderBy("price", "ASC")
        if(order_release.execute_bu=='CMBU'){
            rate_list=rate_list.eq("head__channel",order_release.channel).findAll()
        }else{
            rate_list=rate_list.findAll()
        }
        var rate_id_list=common.arrayList()
        rate_list.forEach(function (rate){
            rate_id_list.add(rate.id)
        })
        //再用城市匹配
        if(!common.isNullOrEmpty(order_release.source_location_city) && !common.isNullOrEmpty(order_release.dest_location_city)){
            var rate_list2=$.queryService.select("tm_basic_rate_line_with_head")
                .eq("equipment",order_release.equipment)
                .eq("head__rate_name","国内陆运费率")
                .ne("custom_arg1","按阶梯重量")
                .ne("head__data_source","TMS4")
                .eq("head__rate_status","1")
                .eq("head__source_location_city",common.get_real_city($,order_release.source_location_city))
                .eq("head__dest_location_city",common.get_real_city($,order_release.dest_location_city))
                .eq("head__execute_bu",order_release.execute_bu)
                .le("head__effective_date",order_release.early_pickup_date)
                .ge("head__expiration_date",order_release.early_pickup_date)
            if(order_release.execute_bu=='CMBU'){
                rate_list2=rate_list2.eq("head__channel",order_release.channel)
            }else{
                //其他bu按照支架条件筛选
                /*if(!common.isNullOrEmpty(order_release.land_rate_label)){
                    rate_list2=rate_list2.eq("head__rate_geo_desc",order_release.land_rate_label)
                }*/
            }
            if(rate_id_list.length){
                rate_list2=rate_list2.notIn("id",rate_id_list).orderBy("price", "ASC").findAll()
            }else {
                rate_list2=rate_list2.orderBy("price", "ASC").findAll()
            }
            if(rate_list2.length>0){
                rate_list2.forEach(function (rate){
                    rate_id_list.add(rate.id)
                })
            }
            rate_list.addAll(rate_list2)
        }

        //使用区县匹配
        if(!common.isNullOrEmpty(order_release.source_location_district) && !common.isNullOrEmpty(order_release.dest_location_district)){
            var rate_list3=$.queryService.select("tm_basic_rate_line_with_head")
                .eq("equipment",order_release.equipment)
                .eq("head__rate_name","国内陆运费率")
                .ne("custom_arg1","按阶梯重量")
                .ne("head__data_source","TMS4")
                .eq("head__rate_status","1")
                .eq("head__source_location_district",order_release.source_location_district)
                .eq("head__dest_location_district",order_release.dest_location_district)
                .eq("head__execute_bu",order_release.execute_bu)
                .le("head__effective_date",order_release.early_pickup_date)
                .ge("head__expiration_date",order_release.early_pickup_date)
            if(order_release.execute_bu=='CMBU'){
                rate_list3=rate_list3.eq("head__channel",order_release.channel)
            }else{
                //其他bu按照支架条件筛选
                /*if(!common.isNullOrEmpty(order_release.land_rate_label)){
                    rate_list3=rate_list3.eq("head__rate_geo_desc",order_release.land_rate_label)
                }*/
            }
            if(rate_id_list.length){
                rate_list3=rate_list3.notIn("id",rate_id_list).orderBy("price", "ASC").findAll()
            }else {
                rate_list3=rate_list3.orderBy("price", "ASC").findAll()
            }
            rate_list.addAll(rate_list3)
        }
        //始发地城市和目的地区县匹配
        if(!common.isNullOrEmpty(order_release.source_location_city) && !common.isNullOrEmpty(order_release.dest_location_district)){
            var rate_list4=$.queryService.select("tm_basic_rate_line_with_head")
                .eq("equipment",order_release.equipment)
                .eq("head__rate_name","国内陆运费率")
                .eq("head__rate_status","1")
                .ne("head__data_source","TMS4")
                .eq("head__source_location_city",common.get_real_city($,order_release.source_location_city))
                .eq("head__dest_location_district",order_release.dest_location_district)
                .eq("head__execute_bu",order_release.execute_bu)
                .le("head__effective_date",order_release.early_pickup_date)
                .ge("head__expiration_date",order_release.early_pickup_date)
                .orderBy("price", "ASC")
                .findAll()
            rate_list4.forEach(function (rate){
                rate_id_list.add(rate.id)
            })
        }
        //目的地城市和始发地区县匹配
        if(!common.isNullOrEmpty(order_release.source_location_district) && !common.isNullOrEmpty(order_release.dest_location_city)){
            var rate_list5=$.queryService.select("tm_basic_rate_line_with_head")
                .eq("equipment",order_release.equipment)
                .eq("head__rate_name","国内陆运费率")
                .ne("head__data_source","TMS4")
                .eq("head__rate_status","1")
                .eq("head__source_location_district",order_release.source_location_district)
                .eq("head__dest_location_city",common.get_real_city($,order_release.dest_location_city))
                .eq("head__execute_bu",order_release.execute_bu)
                .le("head__effective_date",order_release.early_pickup_date)
                .ge("head__expiration_date",order_release.early_pickup_date)
            if(rate_id_list.length){
                rate_list5=rate_list5.notIn("id",rate_id_list).orderBy("price", "ASC").findAll()
            }else {
                rate_list5=rate_list5.orderBy("price", "ASC").findAll()
            }
            if(rate_list5.length>0){
                rate_list5.forEach(function (rate){
                    rate_id_list.add(rate.id)
                })
            }
            rate_list.addAll(rate_list5)
        }
        common.tm_sort_by_attribute($,rate_list,"price")
        logmsg("=====费率筛选出的list为"+common.toJson(rate_list))
        return rate_list
    }

}