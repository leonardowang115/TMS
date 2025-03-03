/**
* 国际目的港费用
* 描述: 1、国际目的港费用导入
* @param $
* @auth hss 20250303
*/
actions.tm_international_dest_port_rate_import_ac = function ($, namespace, request, response) {
    logger.info("===================开始执行》国际目的港费用导入=======================")
    var rows = request.getBody().selectedRows;//Excel里所有的行
    //对数据进行循环操作
     for (var i = 0; i < rows.length; i++) {
        var row=rows[i].header //头数据
        var lines=rows[i].cost.rows //明细数据  
        lines.forEach(function(aux){
            if(aux.cost_type == "目的港拖车单票"){ 
                row.put("dest_trailer_per", aux.price)
            }else if(aux.cost_type == "目的港拖车单价"){ 
                row.put("dest_trailer_fees", aux.price)
            }else if(aux.cost_type == "目的港单票费用"){ 
                row.put("dest_per_bl", aux.price)
            }else if(aux.cost_type == "目的港单柜费用"){ 
                row.put("dest_per_container", aux.price)
            }
        })  
        //查询明细和头数据;batchInsert批量插入暂时报错
       $.queryService.insert("tm_basic_rate_import", rows[i]); 
     }
}


/**
* 国际运费(海陆空)
* 描述: 1、国际运费(海陆空)导入
* @param $
* @auth hss 20250303
*/
actions.tm_international_transport_rate_import_ac = function ($, namespace, request, response) {
    logger.info("===================开始执行》国际运费(海陆空)导入=======================")
    var rows = request.getBody().selectedRows;//Excel里所有的行
    //对数据进行循环操作
     for (var i = 0; i < rows.length; i++) {
        var row=rows[i].header //头数据
        var lines=rows[i].cost.rows //明细数据  
        lines.forEach(function(aux){
            if(aux.cost_type == "海运费单价"){ row.put("sea_container_fees", aux.price)
            }else if(aux.cost_type == "海运单票费用"){ row.put("sea_vote_fees", aux.price)
            }else if(aux.cost_type == "空运费"){ row.put("air_unit_price", aux.price)
            }else if(aux.cost_type == "空运单票费用"){ row.put("air_single_vote", aux.price)
            }else if(aux.cost_type == "国际陆运单柜费用"){ row.put("land_unit_price", aux.price)
            }else if(aux.cost_type == "国际陆运单票费用"){ row.put("land_single_vote", aux.price)
            }else if(aux.cost_type == "国际铁路单柜费用"){ row.put("rail_unit_price", aux.price)
            }else if(aux.cost_type == "国际铁路单票费用"){ row.put("rail_single_vote", aux.price)
            }else if(aux.cost_type == "操作费"){ row.put("operation_fees", aux.price)
            }
        })  
        //查询明细和头数据;batchInsert批量插入暂时报错
       $.queryService.insert("tm_basic_rate_import", rows[i]); 
     }
}



/**
* 国际起运港港杂费
* 描述: 1、国际起运港港杂费导入
* @param $
* @auth hss 20250303
*/
actions.tm_international_port_rate_search_ac = function ($, namespace, request, response) {
    logger.info("===================开始执行》国际起运港港杂费导入=======================")
    var rows = request.getBody().selectedRows;//Excel里所有的行
    //对数据进行循环操作
     for (var i = 0; i < rows.length; i++) {
        var row=rows[i].header //头数据
        var lines=rows[i].cost.rows //明细数据  
        lines.forEach(function(aux){
            if(aux.cost_type == "报关费"){ row.put("customs_charges", aux.price)
            }else if(aux.cost_type == "THC"){ row.put("thc", aux.price)
            }else if(aux.cost_type == "订舱费"){ row.put("booking_fees", aux.price)
            }else if(aux.cost_type == "文件费"){ row.put("doc_fees", aux.price)
            }else if(aux.cost_type == "封志"){ row.put("seal_fees", aux.price)
            }else if(aux.cost_type == "VGM"){ row.put("vgm", aux.price)
            }else if(aux.cost_type == "舱单费"){ row.put("manifest_fees", aux.price)
            }else if(aux.cost_type == "安保费"){ row.put("security_fees", aux.price)
            }else if(aux.cost_type == "港杂费"){ row.put("port_charges", aux.price)
            }else if(aux.cost_type == "进场费"){ row.put("slotting_fees", aux.price)
            }else if(aux.cost_type == "单柜费用"){ row.put("per_container_fees", aux.price)
            }else if(aux.cost_type == "单票费用"){ row.put("per_vote_fees", aux.price)
            }
        })  
        //查询明细和头数据;batchInsert批量插入暂时报错
       $.queryService.insert("tm_basic_rate_import", rows[i]); 
     }
}



/**
* 国际拖车费率
* 描述: 1、国际拖车费率导入
* @param $
* @auth hss 20250303
*/
actions.tm_international_trailer_rate_import_ac = function ($, namespace, request, response) {
    logger.info("===================开始执行》国际拖车费率导入=======================")
    var rows = request.getBody().selectedRows;//Excel里所有的行
    //对数据进行循环操作
     for (var i = 0; i < rows.length; i++) {
        var row=rows[i].header //头数据
        var lines=rows[i].cost.rows //明细数据  
        lines.forEach(function(aux){
            aux.put("cost_type","内陆运费")
            if(aux.equipment == "20GP"){ row.put("20gp", aux.price)
            }else if(aux.equipment == "20DC"){ row.put("20dc", aux.price)
            }else if(aux.equipment == "20RF"){ row.put("20rf", aux.price)
            }else if(aux.equipment == "20OT"){ row.put("20ot", aux.price)
            }else if(aux.equipment == "20FR"){ row.put("20fr", aux.price)
            }else if(aux.equipment == "40GP"){ row.put("40gp", aux.price)
            }else if(aux.equipment == "40DC"){ row.put("40dc", aux.price)
            }else if(aux.equipment == "40HC"){ row.put("40hc", aux.price)
            }else if(aux.equipment == "40RF"){ row.put("40rf", aux.price)
            }else if(aux.equipment == "40RH"){ row.put("40rh", aux.price)
            }else if(aux.equipment == "40OT"){ row.put("40ot", aux.price)
            }else if(aux.equipment == "40FR"){  row.put("40fr", aux.price)
            }else if(aux.equipment == "45GP"){ row.put("45gp", aux.price)
            }else if(aux.equipment == "45HC"){ row.put("45hc", aux.price)
            }else if(aux.equipment == "45RF"){ row.put("45rf", aux.price)
            }else if(aux.equipment == "45RH"){ row.put("45rh", aux.price)
            }else if(aux.equipment == "LCL"){ row.put("lcl", aux.price)
            }else if(aux.equipment == "AIR"){ row.put("air", aux.price)
            }else if(aux.equipment == "框架箱"){ row.put("large", aux.price)
            }
        })  
        //查询明细和头数据;batchInsert批量插入暂时报错
       $.queryService.insert("tm_basic_rate_import", rows[i]); 
     }
}


/**
* 国内陆运费率
* 描述: 1、国内陆运费率导入
* @param $
* @auth hss 20250303
*/
actions.tm_domestic_land_rate_import_ac = function ($, namespace, request, response) {
    logger.info("===================开始执行》国内陆运费率导入=======================")
    var rows = request.getBody().selectedRows;//Excel里所有的行
    //对数据进行循环操作
     for (var i = 0; i < rows.length; i++) {
        var row=rows[i].header //头数据
        var lines=rows[i].cost.rows //明细数据  
        lines.forEach(function(aux){
            aux.put("cost_type","单车运费")
            if(aux.equipment == "4M2平板"){   row.put("4m2_flat", aux.price)
            }else if(aux.equipment == "6M8平板"){ row.put("6m8_flat", aux.price)
            }else if(aux.equipment == "9M6平板"){ row.put("9m6_flat", aux.price)
            }else if(aux.equipment == "13M平板"){ row.put("13m_flat", aux.price)
            }else if(aux.equipment == "13M75平板"){ row.put("13m75_flat", aux.price)
            }else if(aux.equipment == "17M5平板"){ row.put("4m2_box", aux.price)
            }else if(aux.equipment == "4M2厢车"){ row.put("4m2_flat", aux.price)
            }else if(aux.equipment == "6M8厢车"){ row.put("6m8_box", aux.price)
            }else if(aux.equipment == "9M6厢车"){ row.put("9m6_box", aux.price)
            }else if(aux.equipment == "13M厢车"){ row.put("13m_box", aux.price)
            }else if(aux.equipment == "16M5厢车"){ row.put("16m5_box", aux.price)
            }else if(aux.equipment == "17M5厢车"){ row.put("17m5_box", aux.price)
            }else if(aux.equipment == "6M8飞翼"){  row.put("6m8_wing", aux.price)
            }else if(aux.equipment == "9M6飞翼"){ row.put("9m6_wing", aux.price)
            }else if(aux.equipment == "13M飞翼"){ row.put("13m_wing", aux.price)
            }else if(aux.equipment == "16M5飞翼"){ row.put("16m5_wing", aux.price)
            }else if(aux.equipment == "17M5飞翼"){ row.put("17m5_wing", aux.price)
            }else if(aux.equipment == "4M2危化品车"){ row.put("4m2_danger", aux.price)
            }else if(aux.equipment == "6M8危化品车"){ row.put("6m8_danger", aux.price)
            }else if(aux.equipment == "6M8恒温车"){ row.put("6m8_ct", aux.price)
            }else if(aux.equipment == "9M6恒温车"){ row.put("9m6_ct", aux.price)
            }else if(aux.equipment == "配载"){ row.put("stowage", aux.price)
            }else if(aux.equipment == "公路按托"){ row.put("gl_pallet", aux.price)
            }else if(aux.equipment == "公铁按托"){ row.put("gt_pallet", aux.price)
            }else if(aux.equipment == "公水按托"){ row.put("gs_pallet", aux.price)
            }
        })  
        //查询明细和头数据;batchInsert批量插入暂时报错
       $.queryService.insert("tm_basic_rate_import", rows[i]); 
     }
}